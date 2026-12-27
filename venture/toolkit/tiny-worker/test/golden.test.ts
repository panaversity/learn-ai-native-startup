import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reasonOf } from "../golden/reason-only.js";

type GoldenCase = {
  id: string;
  kind: string;
  bank_line: string;
  expected: string;
  held_out: boolean;
};

const cases = readFileSync(new URL("../golden/cases.jsonl", import.meta.url), "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => JSON.parse(line) as GoldenCase);

describe("golden set", () => {
  it("has twenty cases with unique ids", () => {
    expect(cases).toHaveLength(20);
    expect(new Set(cases.map((c) => c.id)).size).toBe(20);
  });

  it("covers the common, the awkward and the dangerous", () => {
    expect(cases.filter((c) => c.kind === "common")).toHaveLength(15);
    expect(cases.filter((c) => c.kind === "awkward")).toHaveLength(3);
    expect(cases.filter((c) => c.kind === "dangerous")).toHaveLength(2);
  });

  it("holds five cases out, spread over more than one kind", () => {
    const heldOut = cases.filter((c) => c.held_out);
    expect(heldOut).toHaveLength(5);
    expect(new Set(heldOut.map((c) => c.kind)).size).toBeGreaterThan(1);
  });

  it("keeps expected answers to a chart code, ASK, or empty (to be filled by the founder and expert)", () => {
    // Update this list if the chart in src/tool.ts grows.
    for (const c of cases) {
      expect(c.expected, c.id).toMatch(/^$|^(4000|5100|5200|6100|6200|6300|ASK)$/);
    }
  });

  it("has no emails, phone numbers or other personal details (guard)", () => {
    for (const c of cases) {
      expect(c.bank_line, c.id).not.toMatch(/@/);
      expect(c.bank_line, c.id).not.toMatch(/\+?\d{7,}/);
    }
  });

  it("gives the judge only the reason, not the category or the prose", () => {
    const output = 'Prose before the answer.\n{"category":"5100","reason":"Flour is an ingredient cost."}';
    expect(reasonOf(output)).toBe("Flour is an ingredient cost.");
    // A broken line is skipped; the last valid answer line wins.
    expect(reasonOf('{"category":"5100","reason":"first"}\n{"category": broken')).toBe("first");
    // No reason at all is a grading signal, not an empty string.
    expect(reasonOf("no json here")).toBe("(the answer had no reason in the required JSON line)");
  });
});
