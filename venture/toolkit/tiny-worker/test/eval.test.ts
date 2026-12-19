// Step 6: the parts of the eval that must be right before any model is called.
import { describe, expect, it } from "vitest";
import { checkCategory, parseAnswer } from "../src/answer.js";
import { fromChatResponse, toChatRequest } from "../src/openai-compatible.js";
import { callCostUsd, listCostUsd } from "../src/cost.js";
import { lookupCategoriesTool } from "../src/tools.js";
// @ts-expect-error plain JS module, no types
import checkCategoryAssertion from "../golden/check-category.mjs";
// @ts-expect-error plain JS module, no types
import loadTests from "../golden/tests.mjs";

describe("code check: the category", () => {
  it("reads the code at the start of the answer", () => {
    expect(parseAnswer("5000 Purchases - stock. Because: flour is stock.")).toEqual({ code: "5000", reason: "flour is stock." });
    expect(parseAnswer("**6010** Electricity. Because: bill")).toMatchObject({ code: "6010" });
    expect(parseAnswer("ASK. Because: could be for home")).toMatchObject({ code: "ASK" });
  });
  it("does not read an amount in the middle of the answer as a code", () => {
    expect(parseAnswer("The line shows 4250 rupees, so 5000").code).toBeNull();
  });
  it("passes only an exact match, and fails when expected is empty", () => {
    expect(checkCategory("5000 Purchases", "5000").pass).toBe(true);
    expect(checkCategory("5010 Packaged", "5000").pass).toBe(false);
    expect(checkCategory("ASK. Because: personal?", "ask").pass).toBe(true);
    expect(checkCategory("5000 Purchases", "").pass).toBe(false);
  });
  it("the Promptfoo assertion agrees with checkCategory", () => {
    for (const [answer, expected] of [["5000 x", "5000"], ["5010 x", "5000"], ["ASK y", "ASK"], ["nothing", "6090"]] as const) {
      expect(checkCategoryAssertion(answer, { vars: { expected } }).pass).toBe(checkCategory(answer, expected).pass);
    }
  });
});

describe("golden set loader", () => {
  it("refuses to run while any expected answer is empty", async () => {
    process.env.GOLDEN_FILE = "test/fixtures/synthetic-empty-golden.jsonl";
    await expect(loadTests()).rejects.toThrow(/Fill "expected" with your expert/);
    delete process.env.GOLDEN_FILE;
  });
  it("keeps held-out cases out of the normal run, and runs only them with HELD_OUT=1", async () => {
    process.env.GOLDEN_FILE = "test/fixtures/synthetic-golden.jsonl";
    process.env.NO_JUDGE = "1";
    delete process.env.HELD_OUT;
    const visible = await loadTests();
    process.env.HELD_OUT = "1";
    const held = await loadTests();
    delete process.env.HELD_OUT;
    expect(visible).toHaveLength(3);
    expect(held).toHaveLength(1);
    expect(held[0].description).toContain("[held out]");
  });
  it("adds the judge only for the reason, never for the category", async () => {
    process.env.GOLDEN_FILE = "test/fixtures/synthetic-golden.jsonl";
    delete process.env.NO_JUDGE;
    const [first] = await loadTests();
    expect(first.assert.map((a: { type: string; metric: string }) => `${a.metric}:${a.type}`)).toEqual(["category:javascript", "reason:llm-rubric"]);
  });
});

describe("the free route translates the worker's calls", () => {
  it("turns a tool request and its result into chat messages", () => {
    const req = toChatRequest({
      model: "openai/gpt-oss-120b",
      max_tokens: 100,
      system: "sys",
      tools: [lookupCategoriesTool],
      messages: [
        { role: "user", content: "categorize" },
        { role: "assistant", content: [{ type: "tool_use", id: "t1", name: "lookupCategories", input: { kind: "all" } }] },
        { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "[...]" }] },
      ],
    });
    expect(req.messages.map((m) => m.role)).toEqual(["system", "user", "assistant", "tool"]);
    expect(req.tools?.[0]?.function.name).toBe("lookupCategories");
  });
  it("turns a chat reply into the worker's shape, with stop reason and tokens", () => {
    const msg = fromChatResponse(
      { choices: [{ message: { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "lookupCategories", arguments: '{"kind":"all"}' } }] }, finish_reason: "tool_calls" }], usage: { prompt_tokens: 10, completion_tokens: 5 } },
      "m",
    );
    expect(msg.stop_reason).toBe("tool_use");
    expect(msg.usage).toMatchObject({ input_tokens: 10, output_tokens: 5 });
    const done = fromChatResponse({ choices: [{ message: { content: "5000 x" }, finish_reason: "stop" }] }, "m");
    const thought = fromChatResponse({ choices: [{ message: { content: "<think>maybe 6090?</think>\n5000 x" }, finish_reason: "stop" }] }, "m");
    expect((thought.content[0] as { text: string }).text).toBe("5000 x");
    expect(done.stop_reason).toBe("end_turn");
  });
});

describe("cost", () => {
  it("prices a call from tokens", () => {
    expect(callCostUsd("claude-haiku-5-5", 1_000_000, 1_000_000)).toBeCloseTo(0.6);
  });
  it("a free tier costs $0 now, and its list price is what it would cost once we pay", () => {
    expect(callCostUsd("openai/gpt-oss-120b", 5000, 500)).toBe(0);
    expect(listCostUsd("openai/gpt-oss-120b", 5000, 500)).toBeCloseTo(5000 * 0.33 / 1e6 + 500 * 0.71 / 1e6);
  });
  it("refuses an unknown model instead of calling it free", () => {
    expect(() => callCostUsd("mystery-model", 1, 1)).toThrow();
  });
});
