// Step 31: the corpus is well formed (100+ cases, valid labels, spans that slice
// back to their value) and the scorer computes honest metrics. The baseline run
// here is the RULES ONLY; the Privacy Filter model's run is recorded separately
// in docs/privacy-filter-eval.md once the model can run.

import { describe, expect, it } from "vitest";
import { buildCorpus, formatReport, rulesOnlyFilter, scoreFilter } from "../../src/privacy/eval.js";

describe("the privacy evaluation", () => {
  const corpus = buildCorpus();

  it("has at least 100 cases with valid, labelled spans", () => {
    expect(corpus.length).toBeGreaterThanOrEqual(100);
    for (const item of corpus) {
      for (const span of item.expected) {
        expect(item.text.slice(span.start, span.end)).toBe(span.value);
      }
      expect(item.text).not.toMatch(/@(?!example\.invalid)[a-z0-9.-]+\.[a-z]{2,}/i); // only example.invalid
    }
  });

  it("scores the rules-only baseline and prints the report", async () => {
    const report = await scoreFilter(rulesOnlyFilter, corpus);
    expect(report.cases).toBe(corpus.length);
    expect(report.expected).toBeGreaterThan(0);
    expect(report.perLabel).toHaveLength(8);
    for (const row of report.perLabel) {
      expect(row.truePositives + row.falseMarks + row.missed).toBeGreaterThanOrEqual(0);
    }
    // The rules are exact on the fixed formats they cover.
    const phone = report.perLabel.find((row) => row.label === "private_phone")!;
    const email = report.perLabel.find((row) => row.label === "private_email")!;
    expect(phone.recall).toBe(100);
    expect(email.recall).toBe(100);
    // The rules cannot find names: that is the model's job, and the report says so.
    const person = report.perLabel.find((row) => row.label === "private_person")!;
    expect(person.recall).toBe(0);
    console.log(formatReport("Rules only (the baseline)", report));
  });
});
