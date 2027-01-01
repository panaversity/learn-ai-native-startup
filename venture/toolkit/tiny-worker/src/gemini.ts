// Why: a free key is enough for a real run. This speaks Gemini's API and hands the
// loop the shapes it already knows, so the loop, its caps and its trace don't change.
// Google may use what its free plan is sent, so it gets made-up data only.

import type { ContentBlock, Message, ModelCall, ModelResponse, TextBlock, ToolDefinition, ToolRequest } from "./types.ts";

type Part = { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: Record<string, unknown> } };
type Reply = {
  candidates?: { finishReason?: string; content?: { parts?: Part[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};
// Why: Gemini refuses the next call unless its own part comes back untouched, with its signature.
type Kept = ContentBlock & { part?: Part };

/** Ours to Gemini's: the whole talk so far. */
export function toGemini(messages: Message[]) {
  const names = new Map<string, { name: string; id?: string }>();
  return messages.map((m) => {
    const role = m.role === "assistant" ? "model" : "user";
    if (typeof m.content === "string") return { role, parts: [{ text: m.content }] };
    const parts = (m.content as (Kept | { type: "tool_result"; tool_use_id: string; content: string })[]).map((b) => {
      if (b.type === "tool_result") {
        const asked = names.get(b.tool_use_id);
        if (!asked) throw new Error(`A result for a tool nobody asked for: ${b.tool_use_id}`);
        return { functionResponse: { ...(asked.id ? { id: asked.id } : {}), name: asked.name, response: { result: b.content } } };
      }
      if (b.type === "tool_use") names.set(b.id, { name: b.name, id: b.part?.functionCall?.id });
      return b.part ?? (b.type === "text" ? { text: b.text } : { functionCall: { name: b.name, args: b.input } });
    });
    return { role, parts };
  });
}

/** Gemini's to ours: one reply. */
export function fromGemini(reply: Reply, turn: number): ModelResponse {
  const first = reply.candidates?.[0];
  const content = (first?.content?.parts ?? []).filter((p) => !p.thought).flatMap((part, i): Kept[] => {
    if (part.functionCall) {
      const { id, name, args } = part.functionCall;
      return [{ type: "tool_use", id: id ?? `call-${turn}-${i}`, name, input: args ?? {}, part } satisfies ToolRequest & { part: Part }];
    }
    return part.text === undefined ? [] : [{ type: "text", text: part.text, part } satisfies TextBlock & { part: Part }];
  });
  const asks = content.some((b) => b.type === "tool_use");
  const use = reply.usageMetadata;
  return {
    stop_reason: first?.finishReason !== "STOP" ? (first?.finishReason ?? "no answer") : asks ? "tool_use" : "end_turn",
    content,
    // Why: thinking is billed as output, so it counts for the cap too.
    usage: { input_tokens: use?.promptTokenCount ?? 0, output_tokens: (use?.candidatesTokenCount ?? 0) + (use?.thoughtsTokenCount ?? 0) },
  };
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const line = globalThis as { geminiLine?: Promise<void> };

/** One call. The free plan allows a few a minute, so calls wait in one line. */
export async function askGemini(model: string, apiKey: string, body: object): Promise<Reply> {
  const gap = Number(process.env.GEMINI_GAP_MS ?? 5_000);
  for (let tries = 1; ; tries++) {
    await (line.geminiLine = (line.geminiLine ?? Promise.resolve()).then(() => sleep(gap * tries)));
    const base = process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com";
    const answer = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    });
    if (answer.ok) return (await answer.json()) as Reply;
    if ((answer.status !== 429 && answer.status < 500) || tries === 5) {
      throw new Error(`Model call failed: ${answer.status} ${(await answer.text()).slice(0, 500)}`);
    }
  }
}

export function geminiModel(model: string, apiKey: string): ModelCall {
  return async (messages: Message[], tools: ToolDefinition[]) =>
    fromGemini(
      await askGemini(model, apiKey, {
        contents: toGemini(messages),
        tools: [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.input_schema })) }],
        generationConfig: { maxOutputTokens: 4096 },
      }),
      messages.length,
    );
}
