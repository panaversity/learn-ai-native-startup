import { afterAll, beforeAll, describe, expect, it } from "vitest";
import LedgerDeskProvider from "../provider.js";

// Recorded mode replays synthetic answers: this tests the pipeline, not quality.
let previous: string | undefined;

beforeAll(() => {
  previous = process.env.RECORDED_ANSWERS;
  process.env.RECORDED_ANSWERS = "1";
});

afterAll(() => {
  if (previous === undefined) delete process.env.RECORDED_ANSWERS;
  else process.env.RECORDED_ANSWERS = previous;
});

describe("the Promptfoo provider in recorded mode", () => {
  it("returns the recorded answer and token usage for a case", async () => {
    const provider = new LedgerDeskProvider({ config: { tier: "frontier" } });
    const result = await provider.callApi("FLOUR SUPPLIER INVOICE 4,250.00 DR", { vars: { id: "C01" } });
    expect(result.error).toBeUndefined();
    expect(result.output).toContain("5100");
    expect(result.tokenUsage).toEqual({ prompt: 1200, completion: 60, total: 1260 });
  });

  it("names the missing case instead of inventing an answer", async () => {
    const provider = new LedgerDeskProvider({ config: { tier: "frontier" } });
    const result = await provider.callApi("anything", { vars: { id: "C99" } });
    expect(result.output).toBe("");
    expect(result.error).toMatch(/No recorded answer for case C99/);
  });

  it("puts the model in the provider id, so the report can price it", () => {
    const provider = new LedgerDeskProvider({ config: { tier: "frontier" } });
    expect(provider.id()).toMatch(/^ledger-desk:/);
  });
});
