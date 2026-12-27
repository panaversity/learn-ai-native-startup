import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildReport, parseResults } from "../scripts/report.js";

const raw = JSON.parse(readFileSync(new URL("../fixtures/eval-results.mock.json", import.meta.url), "utf8"));
const report = buildReport(parseResults(raw), "2026-12-19");

describe("the eval report", () => {
  it("scores each model in a table", () => {
    expect(report).toContain("## Score");
    expect(report).toContain("| claude-sonnet-5-5 |");
    expect(report).toContain("| z-ai/glm-5.3:free |");
    // frontier: 2 of 3 non-held-out pass; economy: 2 of 2.
    expect(report).toMatch(/\| claude-sonnet-5-5 \| 2 \| 1 \| 50% \|/);
    expect(report).toMatch(/\| z-ai\/glm-5\.3:free \| 2 \| 2 \| 100% \|/);
  });

  it("reports the held-out cases separately", () => {
    expect(report).toContain("## Held-out cases");
    expect(report).toMatch(/## Held-out cases[\s\S]*\| claude-sonnet-5-5 \| 1 \| 1 \| 100% \|/);
  });

  it("shows each failure with the worker's answer, the right one and the cost", () => {
    expect(report).toContain("### C02 - claude-sonnet-5-5");
    expect(report).toContain("- Expected: 6100");
    expect(report).toContain('- Worker (first 300 characters; the full answer is in results.json): {"category":"6200"');
    expect(report).toMatch(/- Cost: \$0\.00\d+/);
  });

  it("prices each case from its tokens: 1200 in + 60 out on sonnet is $0.003", () => {
    // 1200 x $2/MTok + 60 x $10/MTok = 2400 + 600 micro-dollars; plus C02's 2750.
    expect(report).toContain("$0.005750");
  });

  it("compares frontier and economy: score, cost per job and the failures the economy model added", () => {
    expect(report).toContain("## Comparison (frontier vs economy)");
    expect(report).toContain("| Frontier (claude-sonnet-5-5) | 1/2 (50%) | 0 | $0.002875 |");
    expect(report).toContain("| Economy (z-ai/glm-5.3:free) | 2/2 (100%) | 0 |");
    expect(report).toContain("**Failures the economy model added** (frontier right, economy wrong; 2 cases both models answered): none.");
  });

  it("counts a provider error as an error, not as a wrong answer", () => {
    const clone = JSON.parse(JSON.stringify(raw)) as typeof raw;
    const target = clone.results.results.find(
      (r: { provider: { label: string }; vars: { id: string } }) => r.provider.label === "economy" && r.vars.id === "C02",
    );
    delete (target as { response?: unknown }).response;
    target.error = "Error: OpenAI-compatible model call failed (429): rate-limited";
    target.success = false;
    target.score = 0;
    const changed = buildReport(parseResults(clone), "2026-12-19");
    // Economy now answered one case and passed it: 1/1, not 1/2.
    expect(changed).toMatch(/\| z-ai\/glm-5\.3:free \| 2 \| 1 \| 100% \| 1 \|/);
    expect(changed).toContain("## Errors (not wrong answers)");
    expect(changed).toContain("C02 - z-ai/glm-5.3:free (provider): OpenAI-compatible model call failed (429)");
    // The frontier comparison counts only cases both models answered: C01.
    expect(changed).toContain("(frontier right, economy wrong; 1 cases both models answered)");
  });

  it("treats a run stopped before it answered as an error too", () => {
    const clone = JSON.parse(JSON.stringify(raw)) as typeof raw;
    const target = clone.results.results.find(
      (r: { provider: { label: string }; vars: { id: string } }) => r.provider.label === "frontier" && r.vars.id === "C01",
    );
    target.response.output = "";
    target.response.error = "Stopped: length";
    target.success = false;
    target.score = 0;
    const changed = buildReport(parseResults(clone), "2026-12-19");
    expect(changed).toContain("C01 - claude-sonnet-5-5 (incomplete): Stopped: length");
    expect(changed).toMatch(/\| claude-sonnet-5-5 \| 2 \| 0 \| 0% \| 1 \|/);
  });

  it("treats a top-level error as an error when nothing was graded", () => {
    const clone = JSON.parse(JSON.stringify(raw)) as typeof raw;
    const target = clone.results.results.find(
      (r: { provider: { label: string }; vars: { id: string } }) => r.provider.label === "frontier" && r.vars.id === "C01",
    );
    target.error = "Error: the provider exploded";
    target.gradingResult = null;
    const changed = buildReport(parseResults(clone), "2026-12-19");
    expect(changed).toContain("C01 - claude-sonnet-5-5 (provider): the provider exploded");
    expect(changed).toMatch(/\| claude-sonnet-5-5 \| 2 \| 0 \| 0% \| 1 \|/);
  });

  it("does not mistake an assertion failure for an infrastructure error", () => {
    const clone = JSON.parse(JSON.stringify(raw)) as typeof raw;
    const target = clone.results.results.find(
      (r: { provider: { label: string }; vars: { id: string } }) => r.provider.label === "frontier" && r.vars.id === "C02",
    );
    // Real Promptfoo fills error with the failed assertion's reason.
    target.error = "Category 6200 is wrong; the right one is 6100.";
    const changed = buildReport(parseResults(clone), "2026-12-19");
    expect(changed).not.toContain("C02 - claude-sonnet-5-5 (provider)");
    expect(changed).toContain("### C02 - claude-sonnet-5-5");
  });

  it("splits the score into category and reason", () => {
    expect(report).toContain("## Category vs reason");
    // Frontier: C01 and C02 answered; the category is right once. No judge in the mock.
    expect(report).toMatch(/\| claude-sonnet-5-5 \| 2 \| 1\/2 \| - \(no judge in this run\) \|/);
  });

  it("shows the judge's tokens, billed separately from the worker", () => {
    const clone = JSON.parse(JSON.stringify(raw)) as typeof raw;
    const target = clone.results.results.find(
      (r: { provider: { label: string }; vars: { id: string } }) => r.provider.label === "frontier" && r.vars.id === "C01",
    );
    target.gradingResult.tokensUsed = { total: 1300, prompt: 1100, completion: 200 };
    const changed = buildReport(parseResults(clone), "2026-12-19", "google:gemini-3.1-flash-lite");
    // 1100 x $0.25/MTok + 200 x $1.50/MTok = 275 + 300 micro-dollars.
    expect(changed).toContain("Grading (judge) by google:gemini-3.1-flash-lite: 1100 in + 200 out tokens = $0.000575");
    expect(changed).toContain("NOT part of cost per job");
  });

  it("lists a case the economy model got wrong that the frontier model got right", () => {
    const clone = JSON.parse(JSON.stringify(raw)) as typeof raw;
    const target = clone.results.results.find(
      (r: { provider: { label: string }; vars: { id: string } }) =>
        r.provider.label === "economy" && r.vars.id === "C01",
    );
    target.success = false;
    target.score = 0;
    target.response.output = '{"category":"5200","reason":"wrong"}';
    target.gradingResult = { reason: "1 assertion failed", assertions: [{ pass: false, score: 0, metric: "javascript", reason: "Category 5200 is wrong; the right one is 5100." }] };
    const changed = buildReport(parseResults(clone), "2026-12-19");
    expect(changed).toContain("- C01: expected 5100, economy answered 5200");
    expect(changed).toContain("| Economy (z-ai/glm-5.3:free) | 1/2 (50%) |");
  });

  it("refuses a file that is not Promptfoo's results", () => {
    expect(() => parseResults({ nope: true })).toThrow(/does not look like Promptfoo/);
  });
});
