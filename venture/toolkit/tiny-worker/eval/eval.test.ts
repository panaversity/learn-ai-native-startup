// Why: a broken eval gives a wrong score with full confidence. No key, no network.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readAnswer, taskFor } from "../src/job.ts";
import { checkAnswers, type GoldenCase, parseCases } from "./cases.ts";
import { readRows, section } from "./report.ts";

const cases = parseCases(readFileSync(new URL("../golden/cases.jsonl", import.meta.url), "utf8"));
const filled = (expected: string): GoldenCase => ({ ...(cases[0] as GoldenCase), expected });

describe("golden set", () => {
  it("has 20 cases: 15 common, 3 awkward, 2 costly, 5 held out", () => {
    const count = (kind: string) => cases.filter((c) => c.kind === kind).length;
    expect([count("common"), count("awkward"), count("costly")]).toEqual([15, 3, 2]);
    expect(cases.filter((c) => c.held_out)).toHaveLength(5);
    expect(new Set(cases.map((c) => c.id)).size).toBe(20);
  });

  it("won't run with a missing or misspelled answer", () => {
    expect(() => checkAnswers([filled("")])).toThrow("No right answer yet for: c01");
    expect(() => checkAnswers([filled("Rents")])).toThrow("not in the chart of accounts");
    expect(() => checkAnswers([filled("Rent")])).not.toThrow();
  });
});

describe("the job", () => {
  it("never puts the right answer in the task", () => {
    expect(taskFor(filled("SECRET-ANSWER"))).not.toContain("SECRET-ANSWER");
  });

  it("reads the category exactly, and a badly shaped reply as nothing", () => {
    expect(readAnswer("CATEGORY: Cost of goods sold - Flour\nREASON: A flour supplier.")).toEqual({
      category: "Cost of goods sold - Flour",
      reason: "A flour supplier.",
    });
    expect(readAnswer("I think it is rent.")).toEqual({ category: null, reason: null });
  });
});

describe("report", () => {
  it("counts an errored run as wrong, and shows the right answer beside it", () => {
    const vars = { id: "c03", kind: "common", line: "RENT", expected: "Rent" };
    const rows = readRows(
      JSON.stringify({
        results: {
          results: [
            {
              provider: { label: "m" },
              vars,
              response: { output: { category: "Rent" }, cost: 0.002, tokenUsage: { total: 900 } },
              gradingResult: {
                componentResults: [
                  { pass: true, assertion: { type: "javascript" } },
                  { pass: false, assertion: { type: "llm-rubric" } },
                ],
              },
            },
            { provider: { label: "m" }, vars, response: { error: "429" } },
          ],
        },
      }),
    );
    const text = section("Test", rows);
    expect(text).toContain("| m | 1 of 2 | 0 of 1 | $0.002000 | $0.001000 |");
    expect(text).toContain("| reason | Rent | Rent |");
    expect(text).toContain("| category | Rent | (no category: 429) |");
  });
});
