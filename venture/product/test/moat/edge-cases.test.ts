// Step 45: the moat edge-case loader and runner. The example set is synthetic;
// the checks are the ones a machine can make, and the runner reports by id.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EDGE_CASE_SOURCES,
  EdgeCaseSetError,
  checkEdgeCaseCount,
  formatEdgeCaseReport,
  parseEdgeCases,
  runEdgeCases,
} from "../../src/moat/edge-cases.js";

const EXAMPLES = readFileSync(new URL("../../evals/edge-cases.jsonl", import.meta.url), "utf8");
const APPROVED = ["supplier-credit", "bank-feed", "cash-close"];
const examples = parseEdgeCases(EXAMPLES, { approvedCategories: APPROVED });

const base: Record<string, unknown> = {
  id: "CASE-1",
  description: "a made-up case",
  input: "BANK LINE 2026-03-01 | DEBIT | -10.00",
  expected: "the expert's answer",
  source: "expert",
  domain_version: "v1",
  category: "supplier-credit",
};

const row = (overrides: Record<string, unknown> = {}): string => JSON.stringify({ ...base, ...overrides });

describe("evals/edge-cases.jsonl", () => {
  it("has three examples, each labelled SYNTHETIC and sourced from the expert or observed", () => {
    expect(examples).toHaveLength(3);
    for (const edge of examples) {
      expect(edge.id).toMatch(/^SYNTH-/);
      expect(edge.description).toContain("SYNTHETIC");
      expect(EDGE_CASE_SOURCES).toContain(edge.source);
    }
    expect(examples.filter((edge) => edge.source === "observed")).toHaveLength(1);
  });

  it("is not the real suite: it is below the twenty cases the README requires", () => {
    const issues = checkEdgeCaseCount(examples);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("3 cases");
    expect(issues[0]).toContain("at least 20");
  });
});

describe("loading the set", () => {
  it("loads a passing set", () => {
    const cases = parseEdgeCases([row(), row({ id: "CASE-2" })].join("\n"), { approvedCategories: APPROVED });
    expect(cases.map((edge) => edge.id)).toEqual(["CASE-1", "CASE-2"]);
  });

  it("names a malformed line", () => {
    expect(() => parseEdgeCases([row(), "not json"].join("\n"), { approvedCategories: APPROVED })).toThrow(
      /line 2: not JSON/,
    );
  });

  it("names a line that is missing a required field", () => {
    const missing = { ...base };
    delete missing.expected;
    expect(() => parseEdgeCases(JSON.stringify(missing), { approvedCategories: APPROVED })).toThrow(/line 1: expected/);
  });

  it("refuses an unapproved category, naming the line and the category", () => {
    expect(() => parseEdgeCases(row({ category: "payments" }), { approvedCategories: APPROVED })).toThrow(
      /line 1 \(CASE-1\): category "payments" is not approved/,
    );
  });

  it("refuses a draft case until the expert confirms it", () => {
    expect(() => parseEdgeCases(row({ draft: true }), { approvedCategories: APPROVED })).toThrow(
      /line 1 \(CASE-1\): draft case refused/,
    );
    expect(parseEdgeCases(row({ draft: true }), { approvedCategories: APPROVED, allowDrafts: true })).toHaveLength(1);
  });

  it("refuses an unsourced case", () => {
    expect(() => parseEdgeCases(row({ source: "assumed" }), { approvedCategories: APPROVED })).toThrow(/line 1: source/);
    const missing = { ...base };
    delete missing.source;
    expect(() => parseEdgeCases(JSON.stringify(missing), { approvedCategories: APPROVED })).toThrow(/line 1: source/);
  });

  it("names both lines of a duplicate id", () => {
    expect(() => parseEdgeCases([row(), row()].join("\n"), { approvedCategories: APPROVED })).toThrow(
      /line 2 \(CASE-1\): duplicate id \(first at line 1\)/,
    );
  });

  it("refuses an empty set, with an EdgeCaseSetError", () => {
    expect(() => parseEdgeCases("\n\n", { approvedCategories: APPROVED })).toThrow(EdgeCaseSetError);
    expect(() => parseEdgeCases("\n\n", { approvedCategories: APPROVED })).toThrow(/the set is empty/);
  });
});

describe("running the set", () => {
  it("passes when every answer matches", async () => {
    const report = await runEdgeCases(examples, (edge) => edge.expected);
    expect(report).toMatchObject({ total: 3, passed: 3, failed: 0 });
    expect(formatEdgeCaseReport(report)).toContain("3 of 3");
  });

  it("names a failing case with the expected answer and the one it got", async () => {
    const report = await runEdgeCases(examples, (edge) => (edge.id === "SYNTH-02" ? "counted twice" : edge.expected));
    expect(report.passed).toBe(2);
    expect(report.failed).toBe(1);
    const text = formatEdgeCaseReport(report);
    expect(text).toContain("2 of 3");
    expect(text).toContain("SYNTH-02");
    expect(text).toContain('expected "Count the refund once');
    expect(text).toContain('got "counted twice"');
  });

  it("ignores spacing, but not wording", async () => {
    const spaced = await runEdgeCases(examples, (edge) => `  ${edge.expected.replace(/ /g, "  ")}  `);
    expect(spaced.passed).toBe(3);
    const shouted = await runEdgeCases(examples, (edge) => edge.expected.toUpperCase());
    expect(shouted.passed).toBe(0);
  });

  it("fails a case whose answerer throws, keeping the error", async () => {
    const report = await runEdgeCases(examples, (edge) => {
      if (edge.id === "SYNTH-03") throw new Error("model timed out");
      return edge.expected;
    });
    expect(report.passed).toBe(2);
    const text = formatEdgeCaseReport(report);
    expect(text).toContain("SYNTH-03");
    expect(text).toContain("error: model timed out");
  });

  it("accepts an async answerer", async () => {
    const report = await runEdgeCases(examples, async (edge) => edge.expected);
    expect(report.passed).toBe(3);
  });
});
