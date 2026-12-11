// The free route: lets the SAME worker loop talk to any OpenAI-compatible chat API
// (Groq's free tier, Cloudflare Workers AI, OpenRouter...). It translates the worker's
// Anthropic-shaped request into a chat-completions request and the reply back, so
// worker.ts doesn't change. No extra package: plain fetch.
import type Anthropic from "@anthropic-ai/sdk";
import type { CallModel } from "./worker.js";

type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ChatToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
type ChatToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type ChatResponse = {
  model?: string;
  choices: { message: { content: string | null; tool_calls?: ChatToolCall[] }; finish_reason: string }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
};

export function toChatRequest(params: Anthropic.MessageCreateParamsNonStreaming) {
  const messages: ChatMessage[] = [];
  if (typeof params.system === "string") messages.push({ role: "system", content: params.system });
  for (const m of params.messages) {
    if (typeof m.content === "string") {
      messages.push({ role: m.role, content: m.content } as ChatMessage);
      continue;
    }
    if (m.role === "assistant") {
      const text = m.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlockParam).text).join("\n");
      const calls = m.content
        .filter((b): b is Anthropic.ToolUseBlockParam => b.type === "tool_use")
        .map((b) => ({ id: b.id, type: "function" as const, function: { name: b.name, arguments: JSON.stringify(b.input) } }));
      messages.push({ role: "assistant", content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
    } else {
      for (const b of m.content) {
        if (b.type === "tool_result") {
          const content = typeof b.content === "string" ? b.content : JSON.stringify(b.content);
          messages.push({ role: "tool", tool_call_id: b.tool_use_id, content: b.is_error ? `ERROR: ${content}` : content });
        } else if (b.type === "text") {
          messages.push({ role: "user", content: b.text });
        }
      }
    }
  }
  const tools = (params.tools ?? []).map((t) => {
    const tool = t as Anthropic.Tool;
    return { type: "function", function: { name: tool.name, description: tool.description, parameters: tool.input_schema } };
  });
  return { model: params.model, max_tokens: params.max_tokens, messages, ...(tools.length ? { tools } : {}) };
}

export function fromChatResponse(res: ChatResponse, model: string): Anthropic.Message {
  const choice = res.choices[0];
  if (!choice) throw new Error("The API returned no choices");
  const content: Anthropic.ContentBlock[] = [];
  // Some open models (Qwen3) put their thinking in <think>...</think> before the answer; keep only the answer.
  const text = (choice.message.content ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (text) content.push({ type: "text", text, citations: null } as Anthropic.TextBlock);
  for (const call of choice.message.tool_calls ?? []) {
    let input: unknown;
    try {
      input = JSON.parse(call.function.arguments || "{}");
    } catch {
      input = { _unparseable: call.function.arguments }; // the tool will reject it as invalid input
    }
    content.push({ type: "tool_use", id: call.id, name: call.function.name, input } as Anthropic.ToolUseBlock);
  }
  const stop =
    choice.finish_reason === "tool_calls" ? "tool_use" : choice.finish_reason === "stop" ? "end_turn" : choice.finish_reason === "length" ? "max_tokens" : choice.finish_reason;
  return {
    id: "chat-compat",
    type: "message",
    role: "assistant",
    model,
    content,
    stop_reason: stop,
    stop_sequence: null,
    usage: { input_tokens: res.usage?.prompt_tokens ?? 0, output_tokens: res.usage?.completion_tokens ?? 0 },
  } as unknown as Anthropic.Message;
}

export function openAiCompatibleCallModel(baseUrl: string, apiKey: string, fetchImpl: typeof fetch = fetch): CallModel {
  return async (params) => {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(toChatRequest(params)),
    });
    if (!res.ok) throw new Error(`The API refused the call (${res.status}): ${(await res.text()).slice(0, 300)}`);
    return fromChatResponse((await res.json()) as ChatResponse, params.model);
  };
}
