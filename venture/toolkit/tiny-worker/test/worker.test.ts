// Tests replay saved model answers: no key, no network, no cost.
import type Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { callCostUsd } from "../src/cost.js";
import { runWorker, type CallModel } from "../src/worker.js";

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url);
const load = (name: string) => JSON.parse(readFileSync(fixture(name), "utf8"));

// Prefer the answers saved from the real run; fall back to the synthetic ones before it.
const happyPath: Anthropic.Message[] = existsSync(fixture("recorded-run.json"))
  ? load("recorded-run.json")
  : load("synthetic-run.json");
const alwaysTool: Anthropic.Message = load("always-tool.json");

// Replays answers in order and remembers what the loop sent, so tests can inspect it.
function replay(answers: Anthropic.Message[]) {
  const sent: Anthropic.MessageCreateParamsNonStreaming[] = [];
  let i = 0;
  const callModel: CallModel = async (params) => {
    sent.push(structuredClone(params));
    const answer = answers[Math.min(i++, answers.length - 1)];
    if (!answer) throw new Error("fixture is empty");
    return answer;
  };
  return { callModel, sent };
}

const TASK = "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' and say why.";

describe("tiny worker", () => {
  it("calls lookupCategories once with a valid input, then stops on the model's answer", async () => {
    const { callModel, sent } = replay(happyPath);
    const result = await runWorker({ task: TASK, callModel });

    const toolCalls = result.trace.flatMap((t) => t.toolsRequested);
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]?.name).toBe("lookupCategories");
    expect(["expense", "all"]).toContain((toolCalls[0]?.input as { kind: string }).kind);

    expect(result.stoppedBecause).toBe("answered");
    expect(result.answer).toBeTruthy();
    expect(result.turns).toBe(happyPath.length);

    // The tool result really went back to the model in the next call.
    const last = sent.at(-1)!;
    const lastUser = last.messages.at(-1)!;
    expect(lastUser.role).toBe("user");
    expect(JSON.stringify(lastUser.content)).toContain("tool_result");
  });

  it("stops at the five-turn cap when the model keeps asking for the tool", async () => {
    const { callModel, sent } = replay([alwaysTool]);
    // A high dollar cap here, so only the turn cap can stop it.
    const result = await runWorker({ task: TASK, callModel, maxCostUsd: 100 });
    expect(result.stoppedBecause).toBe("turn_cap");
    expect(result.answer).toBeNull();
    expect(sent).toHaveLength(5);
  });

  it("stops at the five-cent cap before the turn cap", async () => {
    const { callModel, sent } = replay([alwaysTool]);
    // Each call costs 1000*$4/M + 50*$20/M = $0.005. A one-cent cap stops after two calls.
    const result = await runWorker({ task: TASK, callModel, maxCostUsd: 0.01 });
    expect(result.stoppedBecause).toBe("dollar_cap");
    expect(sent).toHaveLength(2);
    expect(result.totalCostUsd).toBeCloseTo(0.01, 6);
  });

  it("writes tokens and cost for every call to the trace", async () => {
    const { callModel } = replay(happyPath);
    const result = await runWorker({ task: TASK, callModel });
    for (const [i, t] of result.trace.entries()) {
      const usage = happyPath[i]!.usage;
      expect(t.inputTokens).toBe(usage.input_tokens);
      expect(t.outputTokens).toBe(usage.output_tokens);
      expect(t.costUsd).toBeCloseTo(callCostUsd(t.model, usage.input_tokens, usage.output_tokens), 9);
    }
  });
});

describe("output token limit per call", () => {
  it("sends 4000 by default and the configured limit when one is set (free tiers cap output tokens a minute)", async () => {
    const a = replay(happyPath);
    await runWorker({ task: TASK, callModel: a.callModel });
    expect(a.sent[0].max_tokens).toBe(4000);
    const b = replay(happyPath);
    await runWorker({ task: TASK, callModel: b.callModel, maxTokens: 600 });
    expect(b.sent.every((p) => p.max_tokens === 600)).toBe(true);
  });
});
