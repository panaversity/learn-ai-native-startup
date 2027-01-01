// Why: Gemini refuses a talk whose signatures were lost, and that shows only on the live model. No key, no network.

import { describe, expect, it } from "vitest";
import { fromGemini, toGemini } from "./gemini.ts";
import { runLoop } from "./loop.ts";
import { priceFor } from "./price.ts";
import type { Message } from "./types.ts";

const ask = { functionCall: { id: "a1", name: "lookupCategories", args: { business: "Sample Bakery" } }, thoughtSignature: "sig" };
const usageMetadata = { promptTokenCount: 100, candidatesTokenCount: 10, thoughtsTokenCount: 5 };
const replies = [
  { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "hm", thought: true }, ask] } }], usageMetadata },
  { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Flour." }] } }], usageMetadata },
];

describe("a Gemini model in the same loop", () => {
  it("gets its own part back untouched, and the tool's result beside its name", async () => {
    const seen: ReturnType<typeof toGemini>[] = [];
    const result = await runLoop({
      task: "Which?", price: priceFor("gemini-3.5-flash-lite"),
      callModel: async (messages: Message[]) => { seen.push(toGemini(messages)); return fromGemini(replies[seen.length - 1]!, messages.length); },
    });
    expect(result).toMatchObject({ stopReason: "answer", answer: "Flour.", toolCalls: 1 });
    expect(result.trace[0]).toMatchObject({ inputTokens: 100, outputTokens: 15, stopReason: "tool_use" });
    expect(seen[1]![1]).toEqual({ role: "model", parts: [ask] });
    expect(seen[1]![2]!.parts[0]).toMatchObject({ functionResponse: { id: "a1", name: "lookupCategories" } });
  });

  it("is never an answer when it was cut off or blocked", () => {
    expect(fromGemini({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "Fl" }] } }] }, 1).stop_reason).toBe("MAX_TOKENS");
    expect(fromGemini({}, 1).stop_reason).toBe("no answer");
  });
});
