// Why: these tests run from recorded answers. No key, no network, no cost.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runLoop } from "./loop.ts";
import { priceFor } from "./price.ts";
import type { Message, ModelCall, ModelResponse, ToolDefinition } from "./types.ts";

function fixture(name: string): ModelResponse[] {
  const path = new URL(`../fixtures/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(path, "utf8")) as ModelResponse[];
}

/** Why: a fake model that plays the recorded answers in order and keeps what it got. */
function recordedModel(name: string) {
  const answers = fixture(name);
  const seen: Message[][] = [];
  const callModel: ModelCall = async (messages: Message[], _tools: ToolDefinition[]) => {
    seen.push(structuredClone(messages));
    return answers[Math.min(seen.length - 1, answers.length - 1)];
  };
  return { callModel, seen };
}

const TASK = "Suggest a category for 'METRO FLOUR SUPPLY 4,250.00 DR'.";

describe("tiny worker loop", () => {
  it("runs the tool once, sends the result back, and stops on the answer", async () => {
    const { callModel, seen } = recordedModel("tool-then-answer");

    const result = await runLoop({ callModel, task: TASK });

    expect(result.stopReason).toBe("answer");
    expect(result.toolCalls).toBe(1);
    expect(result.trace).toHaveLength(2);
    expect(result.trace[0]?.tools).toEqual([
      { name: "lookupCategories", input: { business: "Sample Bakery" } },
    ]);
    expect(result.answer).toContain("Cost of goods sold - Flour");

    // The second call must carry the tool result, or the model has no new facts.
    const secondCall = JSON.stringify(seen[1]);
    expect(secondCall).toContain("tool_result");
    expect(secondCall).toContain("Cost of goods sold - Flour");
  });

  it("stops at the turn cap when the model keeps asking for the tool", async () => {
    const { callModel } = recordedModel("always-tool");

    const result = await runLoop({ callModel, task: TASK });

    expect(result.stopReason).toBe("turn_cap");
    expect(result.trace).toHaveLength(5);
    expect(result.toolCalls).toBe(5);
    expect(result.answer).toBe("");
  });

  it("stops at the dollar cap before a second call", async () => {
    const { callModel } = recordedModel("expensive-turn");

    const result = await runLoop({ callModel, task: TASK });

    expect(result.stopReason).toBe("cost_cap");
    expect(result.trace).toHaveLength(1);
    expect(result.totalCostUsd).toBeGreaterThan(0.05);
  });

  it("answers every tool request when the model asks for two at once", async () => {
    const { callModel, seen } = recordedModel("two-tools");
    const result = await runLoop({ callModel, task: TASK });
    expect(result.stopReason).toBe("answer");
    expect(result.toolCalls).toBe(2);
    const results = seen[1]?.at(-1)?.content as { tool_use_id: string }[];
    expect(results.map((r) => r.tool_use_id)).toEqual(["toolu_a", "toolu_b"]);
  });

  it("does not call a cut-off reply an answer", async () => {
    const { callModel } = recordedModel("cut-off");
    const result = await runLoop({ callModel, task: TASK });
    expect(result.stopReason).toBe("incomplete");
  });

  it("refuses a model whose price it does not know", () => {
    expect(() => priceFor("unknown-model")).toThrow("No price for model");
  });

  it("costs nothing to run: the fake model never calls the network", async () => {
    const { callModel } = recordedModel("tool-then-answer");
    const result = await runLoop({ callModel, task: TASK });
    expect(result.totalCostUsd).toBeLessThan(0.05);
    expect(result.totalCostUsd).toBeGreaterThan(0);
  });
});
