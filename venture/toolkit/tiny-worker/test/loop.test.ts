// Tests replay recorded replies: no key, no network, no cost.
// They check the loop's logic - what it runs and why it stops - not the model's words.

import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runWorker } from "../src/loop.js";
import { recordedModel, type Fixture } from "../src/model.js";
import { DEFAULT_TASK, SYSTEM_PROMPT } from "../src/prompts.js";
import { lookupCategories, lookupCategoriesSchema } from "../src/tool.js";
import type { Reply } from "../src/types.js";

const MODEL = "claude-sonnet-5-5";

const loadFixture = (name: string): Fixture =>
  JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8")) as Fixture;

// Prefer the real recorded run once it exists (`npx tsx src/run.ts` writes it on an
// answering run). Until the API can serve the request, a hand-written mock stands in;
// it is labeled inside the file, so it can never be mistaken for real model output.
const answerFixture = existsSync(new URL("../fixtures/bakery-run.json", import.meta.url))
  ? "bakery-run.json"
  : "bakery-run.mock.json";

const run = async (fixture: Fixture) => {
  const toolCalls: Array<{ name: string; input: unknown }> = [];
  const result = await runWorker({
    model: recordedModel(fixture),
    modelId: MODEL,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: DEFAULT_TASK }],
    tools: [lookupCategoriesSchema],
    runTool: (name, input) => {
      toolCalls.push({ name, input });
      return lookupCategories(input);
    },
  });
  return { result, toolCalls };
};

describe("the tiny worker loop", () => {
  it("runs the tool once with the input the model asked for, then stops on the answer", async () => {
    if (answerFixture !== "bakery-run.json") {
      console.warn("Using the MOCK answer fixture: run `npx tsx src/run.ts` once the API can serve the request.");
    }
    const { result, toolCalls } = await run(loadFixture(answerFixture));

    expect(toolCalls).toEqual([{ name: "lookupCategories", input: { business: "Sunrise Bakery" } }]);
    expect(result.stopReason).toBe("end_turn");
    expect(result.answer.trim().length).toBeGreaterThan(0);
    expect(result.trace[0]?.toolRequested).toBe("lookupCategories");
  });

  it("stops at the turn cap when the model keeps asking for the tool", async () => {
    const { result } = await run(loadFixture("turn-cap.json"));

    expect(result.stopReason).toBe("turn_cap");
    expect(result.trace).toHaveLength(5);
  });

  it("stops at the dollar cap when one call is expensive", async () => {
    // 30,000 input tokens at $2 per MTok is 6 cents: over the cap after one call.
    const expensive: Reply = {
      stop_reason: "tool_use",
      content: [
        {
          type: "tool_use",
          id: "toolu_expensive_1",
          name: "lookupCategories",
          input: { business: "Sunrise Bakery" },
        },
      ],
      usage: { input_tokens: 30_000, output_tokens: 100 },
    };

    const { result } = await run({ repeatLast: true, replies: [expensive] });

    expect(result.stopReason).toBe("dollar_cap");
    expect(result.trace).toHaveLength(1);
  });
});
