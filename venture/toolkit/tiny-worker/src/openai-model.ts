// An OpenAI-compatible model adapter: the /chat/completions shape used by OpenRouter,
// Groq, Workers AI, Gemini's OpenAI endpoint and others. It translates our internal
// request into that shape, and the reply back into the Reply the loop already understands.
// The Anthropic adapter in model.ts stays unchanged: this is a second model, not a replacement.

import type { Model } from "./model.js";
import type { ContentBlock, Message, Reply, ToolSchema } from "./types.js";
import { providerHttpError } from "./http-error.js";

type OpenAiToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  // Gemini's OpenAI-compatible endpoint puts a thought_signature here; it must be
  // sent back on the next turn or the follow-up request is rejected (400).
  extra_content?: Record<string, unknown>;
};

export type OpenAiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: OpenAiToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type OpenAiTool = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type OpenAiReplyBody = {
  choices: Array<{
    finish_reason: string | null;
    message: { content: string | null; tool_calls?: OpenAiToolCall[] };
  }>;
  usage?: { prompt_tokens: number; completion_tokens: number };
};

// Our conversation -> the OpenAI message list. The system prompt goes first, an assistant
// turn carries its text and its tool calls, and each tool result is its own "tool" message.
export function toOpenAiMessages(system: string, messages: Message[]): OpenAiMessage[] {
  const translated: OpenAiMessage[] = [{ role: "system", content: system }];

  for (const message of messages) {
    if (message.role === "assistant") {
      let text = "";
      const toolCalls: OpenAiToolCall[] = [];
      for (const block of message.content) {
        if (block.type === "text") {
          text = text ? `${text}\n${block.text}` : block.text;
        } else {
          toolCalls.push({
            id: block.id,
            type: "function",
            function: { name: block.name, arguments: JSON.stringify(block.input) },
            ...(block.extra_content ? { extra_content: block.extra_content } : {}),
          });
        }
      }
      translated.push(
        toolCalls.length > 0
          ? { role: "assistant", content: text.length > 0 ? text : null, tool_calls: toolCalls }
          : { role: "assistant", content: text.length > 0 ? text : null },
      );
    } else if (typeof message.content === "string") {
      translated.push({ role: "user", content: message.content });
    } else {
      // OpenAI wants one "tool" message per result, right after the assistant turn.
      for (const result of message.content) {
        translated.push({ role: "tool", tool_call_id: result.tool_use_id, content: result.content });
      }
    }
  }

  return translated;
}

// Our tool schemas -> OpenAI function definitions. The JSON Schema we already send is
// exactly what OpenAI calls "parameters", so the tool keeps its typed input.
export function toOpenAiTools(tools: ToolSchema[]): OpenAiTool[] {
  return tools.map((tool) => ({
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.input_schema },
  }));
}

function parseArguments(call: OpenAiToolCall): unknown {
  try {
    return JSON.parse(call.function.arguments || "{}");
  } catch {
    throw new Error(`The model sent arguments that are not JSON for tool "${call.function.name}".`);
  }
}

// A token count must be a real number before it can drive the dollar cap: a missing,
// negative or non-numeric count would otherwise become NaN and silently defeat the cap.
function tokenCount(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(
      `The model reply's usage.${field} is missing or invalid (expected a finite, non-negative number); the cost cap cannot be trusted.`,
    );
  }
  return value;
}

// The OpenAI reply -> our Reply. Stop reasons are mapped so the loop's logic is unchanged:
// "tool_calls" becomes "tool_use" and "stop" becomes "end_turn"; any other reason is kept.
export function fromOpenAiReply(body: OpenAiReplyBody): Reply {
  const choice = body.choices[0];
  if (!choice) throw new Error("The model returned no choices.");
  if (!choice.message) {
    throw new Error("The model's choice had no message; this response format is not supported.");
  }
  // Without usage the dollar cap cannot be trusted, so refuse the reply rather than count it as free.
  if (!body.usage) {
    throw new Error("The model reply had no usage (tokens); the cost cap cannot be trusted without it.");
  }
  const inputTokens = tokenCount(body.usage.prompt_tokens, "prompt_tokens");
  const outputTokens = tokenCount(body.usage.completion_tokens, "completion_tokens");

  const content: ContentBlock[] = [];
  if (choice.message.content !== null && choice.message.content !== undefined) {
    if (typeof choice.message.content !== "string") {
      throw new Error("The model's message content is not text; this response format is not supported.");
    }
    if (choice.message.content.length > 0) {
      content.push({ type: "text", text: choice.message.content });
    }
  }
  for (const call of choice.message.tool_calls ?? []) {
    // The id is how the tool result is matched back to its call, so a call without one is refused.
    if (typeof call.id !== "string" || call.id.length === 0) {
      throw new Error("The model sent a tool call without an id; its result could not be matched.");
    }
    if (!call.function || typeof call.function.name !== "string") {
      throw new Error("The model sent a tool call without a function name.");
    }
    content.push({
      type: "tool_use",
      id: call.id,
      name: call.function.name,
      input: parseArguments(call),
      ...(call.extra_content ? { extra_content: call.extra_content } : {}),
    });
  }

  const stopReason =
    choice.finish_reason === "tool_calls"
      ? "tool_use"
      : choice.finish_reason === "stop"
        ? "end_turn"
        : (choice.finish_reason ?? "end_turn");

  return {
    stop_reason: stopReason,
    content,
    usage: { input_tokens: inputTokens, output_tokens: outputTokens },
  };
}

// A 429 or a 5xx is the provider's problem, not the worker's: waiting and trying
// again is cheaper than throwing the case away. Retry-After wins when the provider
// sends it, because it knows when its window resets; otherwise the wait doubles
// each time. A wait longer than maxDelayMs is refused instead of blocking the run.
export type RetryOptions = {
  // Total attempts, including the first one. 1 disables retrying.
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  // Injectable for tests; defaults to a real timer.
  sleep?: (ms: number) => Promise<void>;
};

const DEFAULT_RETRY: Required<Omit<RetryOptions, "sleep">> = {
  maxAttempts: 4,
  baseDelayMs: 1_000,
  maxDelayMs: 60_000,
};

// Retry-After is either a number of seconds or an HTTP date. Anything else is ignored.
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed) * 1_000);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - now);
}

function isRetryable(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// A model is still just a function: request in, one reply out. This one speaks the
// OpenAI chat-completions API, so any approved provider with that shape can be used.
export function openaiCompatibleModel(opts: {
  apiKey: string;
  model: string;
  baseUrl: string;
  maxTokens?: number;
  // Optional provider slugs to avoid (OpenRouter's provider.ignore).
  ignoreProviders?: string[];
  // Defaults to four attempts with a doubling wait; false turns retrying off.
  retry?: RetryOptions | false;
}): Model {
  const baseUrl = opts.baseUrl.trim().replace(/\/+$/, "");
  // The URL is parsed, not just pattern-matched: a half-typed value should fail here
  // with a clear message, not as a confusing fetch error later.
  let parsedBaseUrl: URL;
  try {
    parsedBaseUrl = new URL(baseUrl);
  } catch {
    throw new Error(
      "The OpenAI-compatible base URL is not a valid URL (for example https://openrouter.ai/api/v1).",
    );
  }
  // HTTPS only: the key travels in the Authorization header on every call.
  if (parsedBaseUrl.protocol !== "https:") {
    throw new Error(
      "The OpenAI-compatible base URL must start with https:// so the key is never sent in clear text.",
    );
  }
  // The endpoint is appended below, so a base URL that already includes it would call it twice.
  if (baseUrl.endsWith("/chat/completions")) {
    throw new Error(
      "The OpenAI-compatible base URL must not end in /chat/completions; give the API root (for example https://openrouter.ai/api/v1) and the endpoint is appended once.",
    );
  }

  const retry = opts.retry === false ? undefined : { ...DEFAULT_RETRY, ...opts.retry };
  const sleep = retry?.sleep ?? realSleep;
  const maxAttempts = retry?.maxAttempts ?? 1;
  // Reasoning models (Gemini 3 and 4, for example) spend part of this budget on
  // hidden thinking before they answer. 1024 truncated whole answers in the step 6
  // eval, so leave headroom; the loop's turn and dollar caps still bound the run.
  const maxTokens = opts.maxTokens ?? 4096;

  return async ({ system, messages, tools }) => {
    const requestBody = JSON.stringify({
      model: opts.model,
      max_tokens: maxTokens,
      messages: toOpenAiMessages(system, messages),
      tools: toOpenAiTools(tools),
      tool_choice: "auto",
      // Only sent when asked for: providers to avoid, e.g. one that keeps returning 429.
      ...(opts.ignoreProviders && opts.ignoreProviders.length > 0
        ? { provider: { ignore: opts.ignoreProviders } }
        : {}),
    });

    for (let attempt = 1; ; attempt += 1) {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${opts.apiKey}`,
        },
        body: requestBody,
      });
      if (response.ok) {
        return fromOpenAiReply((await response.json()) as OpenAiReplyBody);
      }

      // The body is never included: it can echo headers or keys. The status is enough to act on.
      if (!isRetryable(response.status) || attempt >= maxAttempts) {
        throw providerHttpError("OpenAI-compatible", response);
      }

      // The body is not read, so release the connection before waiting.
      await response.body?.cancel().catch(() => {});

      const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
      // A wait longer than we are willing to block for means this run should stop,
      // not sit for an hour: the caller can decide when to try again.
      if (retryAfterMs !== undefined && retryAfterMs > (retry?.maxDelayMs ?? DEFAULT_RETRY.maxDelayMs)) {
        throw providerHttpError("OpenAI-compatible", response);
      }
      const backoff = Math.min(
        retry?.maxDelayMs ?? DEFAULT_RETRY.maxDelayMs,
        (retry?.baseDelayMs ?? DEFAULT_RETRY.baseDelayMs) * 2 ** (attempt - 1),
      );
      await sleep(retryAfterMs ?? backoff);
    }
  };
}
