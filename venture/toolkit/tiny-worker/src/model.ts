// A model is just a function: a request in, one reply out.
// The real one calls the Messages API; the recorded one replays saved replies, so tests need no key.

import type { ContentBlock, Message, Reply, ToolSchema } from "./types.js";
import { providerHttpError } from "./http-error.js";

export type ModelRequest = { system: string; messages: Message[]; tools: ToolSchema[] };
export type Model = (request: ModelRequest) => Promise<Reply>;

const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01"; // the date the request format was fixed

export function anthropicModel(opts: { apiKey: string; model: string; maxTokens?: number }): Model {
  return async ({ system, messages, tools }) => {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": opts.apiKey,
        "anthropic-version": API_VERSION,
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: opts.maxTokens ?? 1024,
        system,
        messages,
        tools,
      }),
    });
    if (!response.ok) {
      // The body is never included: it can echo headers or keys. The status is enough to act on.
      throw providerHttpError("Anthropic", response);
    }

    const body = (await response.json()) as {
      stop_reason: string | null;
      content: Array<{ type: string; text?: string; id?: string; name?: string; input?: unknown }>;
      usage: { input_tokens: number; output_tokens: number };
    };

    // Keep only what the loop understands: text and tool requests.
    const content: ContentBlock[] = [];
    for (const block of body.content) {
      if (block.type === "text") content.push({ type: "text", text: String(block.text) });
      else if (block.type === "tool_use") {
        content.push({ type: "tool_use", id: String(block.id), name: String(block.name), input: block.input });
      }
    }

    return {
      stop_reason: body.stop_reason ?? "end_turn",
      content,
      usage: { input_tokens: body.usage.input_tokens, output_tokens: body.usage.output_tokens },
    };
  };
}

// A fixture is saved replies from a real run. repeatLast lets a test say
// "the model keeps asking for the tool", so the turn cap has something to stop.
export type Fixture = { repeatLast: boolean; replies: Reply[] };

export function recordedModel(fixture: Fixture): Model {
  let next = 0;
  return async () => {
    const reply = fixture.replies[next] ?? (fixture.repeatLast ? fixture.replies.at(-1) : undefined);
    if (!reply) throw new Error("The recorded fixture ran out of replies.");
    next += 1;
    return reply;
  };
}
