
import { describe, expect, it } from "vitest";
import { checkCategory, formatUsd, parseWorkerAnswer } from "../golden/check.js";
import { costMicroUsd, requirePrices } from "../src/prices.js";

describe("parseWorkerAnswer", () => {
  it("finds the answer line after prose", () => {
    const answer = parseWorkerAnswer("The flour is an ingredient.\n{\"category\":\"5100\",\"reason\":\"Flour is an ingredient cost.\"}");
    expect(answer).toEqual({ category: "5100", reason: "Flour is an ingredient cost." });
  });

  it("takes the last valid line when an earlier one is broken", () => {
    const answer = parseWorkerAnswer("{\"category\":\n{\"category\":\"6100\",\"reason\":\"It is electricity.\"}");
    expect(answer.category).toBe("6100");
  });

  it("refuses output with no answer line", () => {
    expect(() => parseWorkerAnswer("I would categorize this as utilities.")).toThrow(/No answer line/);
  });
});

describe("checkCategory (the code check)", () => {
  it("fails loudly when the expected answer is empty", () => {
    const check = checkCategory("{\"category\":\"5100\",\"reason\":\"x\"}", "");
    expect(check.pass).toBe(false);
    expect(check.reason).toMatch(/NEEDS HUMAN/);
  });

  it("passes the same category written differently, and fails a different one", () => {
    expect(checkCategory("{\"category\":\"5100\",\"reason\":\"x\"}", "5100").pass).toBe(true);
    const wrong = checkCategory("{\"category\":\"6200\",\"reason\":\"x\"}", "5100");
    expect(wrong.pass).toBe(false);
    expect(wrong.reason).toMatch(/right one is 5100/);
  });

  it("passes a code with its name and detail, and a case-insensitive word", () => {
    expect(checkCategory("{\"category\":\"5100 - Cost of goods sold - ingredients\",\"reason\":\"x\"}", "5100").pass).toBe(true);
    expect(checkCategory("{\"category\":\"ask - needs the bill\",\"reason\":\"x\"}", "ASK").pass).toBe(true);
    expect(checkCategory("{\"category\":\" 5100 \",\"reason\":\"x\"}", "5100").pass).toBe(true);
  });

  it("never passes a different code, or a negation that names the right word", () => {
    expect(checkCategory("{\"category\":\"5101 - Cost of goods sold\",\"reason\":\"x\"}", "5100").pass).toBe(false);
    expect(checkCategory("{\"category\":\"cost of goods sold, not sales\",\"reason\":\"x\"}", "Sales").pass).toBe(false);
  });
});

describe("prices", () => {
  it("costs a call in micro-dollars: one million input tokens at $2/MTok is $2", () => {
    expect(costMicroUsd("claude-sonnet-5-5", { input_tokens: 1_000_000, output_tokens: 0 })).toBe(2_000_000);
    expect(formatUsd(2_000_000)).toBe("$2.000000");
  });

  it("stays an integer number of micro-dollars for a fractional price", () => {
    // gemini-3.5-flash-lite input is $0.30/MTok: 1000 tokens = 300 micro-dollars, never float drift.
    const cost = costMicroUsd("gemini-3.5-flash-lite", { input_tokens: 1000, output_tokens: 0 });
    expect(cost).toBe(300);
    expect(Number.isInteger(cost)).toBe(true);
  });

  it("refuses an unpriced model instead of guessing", () => {
    expect(() => requirePrices("model-with-no-price")).toThrow(/No price for model/);
  });
});
