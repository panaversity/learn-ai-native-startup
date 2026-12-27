// Step 35: a small, capped run of the load harness. It proves the harness refuses
// without a budget cap, estimates before it runs, reports percentiles and failures,
// and costs nothing (recorded answers only, no model).

import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LoadRefusal, estimateLoad, main, parseLoadArgs, percentile, type LoadSummary } from "../../scripts/load-test.js";

const dirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "ledger-load-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function capture(): { lines: string[]; errors: string[]; out: (line: string) => void; err: (line: string) => void } {
  const lines: string[] = [];
  const errors: string[] = [];
  return { lines, errors, out: (line) => lines.push(line), err: (line) => errors.push(line) };
}

const SMALL = ["--pilot-jobs-per-month", "2", "--multiple", "2", "--price-per-job-usd", "0.01", "--max-cost-usd", "1"];

describe("the load harness", () => {
  it("refuses to run without an explicit budget cap", async () => {
    const io = capture();
    const code = await main(["--pilot-jobs-per-month", "2", "--multiple", "2", "--out", join(tempDir(), "summary.json")], io);
    expect(code).toBe(2);
    expect(io.errors.join("\n")).toMatch(/--max-cost-usd is required/);
    expect(() => parseLoadArgs([])).toThrowError(LoadRefusal);
    expect(() => parseLoadArgs(["--pilot-jobs-per-month", "2"])).toThrowError(/--max-cost-usd is required/);
  });

  it("estimates the cost from the per-job price before anything runs", () => {
    const estimate = estimateLoad(parseLoadArgs(["--pilot-jobs-per-month", "20", "--max-cost-usd", "50"]));
    expect(estimate.jobs).toBe(200); // the default multiple is 10
    expect(estimate.estimatedCostUsd).toBe(41.4); // 200 x $0.207
    expect(estimate.withinCap).toBe(true);
  });

  it("refuses when the estimate is over the cap", async () => {
    const io = capture();
    const code = await main(["--pilot-jobs-per-month", "2", "--multiple", "2", "--price-per-job-usd", "1", "--max-cost-usd", "1", "--out", join(tempDir(), "summary.json")], io);
    expect(code).toBe(2);
    expect(io.errors.join("\n")).toMatch(/over the cap/);
  });

  it("prints the estimate and stops for approval unless --approved is passed", async () => {
    const path = join(tempDir(), "summary.json");
    const io = capture();
    const code = await main([...SMALL, "--out", path], io);
    expect(code).toBe(3);
    const text = io.lines.join("\n");
    expect(text).toContain("Estimated model cost");
    expect(text).toContain("$0.0400"); // 4 jobs x $0.01
    expect(text).toContain("Not approved");
    expect(text).not.toContain("p50");
    expect(existsSync(path)).toBe(false); // no run, no summary
  });

  it("runs a few made-up closes at zero cost and reports percentiles in a JSON summary", async () => {
    const path = join(tempDir(), "summary.json");
    const io = capture();
    const code = await main([...SMALL, "--approved", "--out", path], io);
    expect(code).toBe(0);

    const text = io.lines.join("\n");
    expect(text.indexOf("Estimated model cost")).toBeLessThan(text.indexOf("start "));
    expect(text).toContain("so this run costs $0");

    const summary = JSON.parse(readFileSync(path, "utf8")) as LoadSummary;
    expect(summary.mode.callsRealModel).toBe(false);
    expect(summary.mode.model).toBe("recorded answers replayed");
    expect(summary.cost.actualUsd).toBe(0);
    expect(summary.cost.estimatedUsd).toBe(0.04);
    expect(summary.volume.closes).toBe(4);
    expect(summary.volume.busiestMoment).toContain("all 4 closes started at once");
    expect(summary.operations.start.count).toBe(4);
    expect(summary.operations.start.p50Ms).not.toBeNull();
    expect(summary.operations.start.p95Ms).not.toBeNull();
    expect(summary.operations.start.p99Ms).not.toBeNull();
    expect(summary.operations["owner-answer"].count).toBe(4);
    expect(summary.operations.review.count).toBe(4);
    expect(summary.failures).toEqual([]);
    expect(summary.checks.crossCompanyLeaks).toBe(0);
    expect(summary.checks.duplicateStarts).toBe(4);
    expect(summary.checks.duplicateStartsThatRanAgain).toBe(0);
    expect(summary.volume.statuses.done).toBe(4);
  });

  it("attributes an injected failure to the operation it happened in", async () => {
    const path = join(tempDir(), "summary.json");
    const io = capture();
    const code = await main(["--pilot-jobs-per-month", "2", "--multiple", "1", "--max-cost-usd", "10", "--fail-rate", "100", "--approved", "--out", path], io);
    expect(code).toBe(0);

    const summary = JSON.parse(readFileSync(path, "utf8")) as LoadSummary;
    expect(summary.operations.start.failures).toBe(1); // job 1 failed in reconcile
    expect(summary.operations["owner-answer"].count).toBe(1); // job 2 got through the start
    expect(summary.operations.review.failures).toBe(1); // job 2 failed at delivery
    expect(summary.failures.map((failure) => failure.operation).sort()).toEqual(["review", "start"]);
    expect(summary.failures.every((failure) => failure.correlationId.startsWith("job-load-"))).toBe(true);
  });

  it("computes percentiles from recorded latencies", () => {
    expect(percentile([], 50)).toBeNull();
    expect(percentile([10], 99)).toBe(10);
    const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentile(ten, 50)).toBe(5);
    expect(percentile(ten, 90)).toBe(9);
    expect(percentile(ten, 95)).toBe(10);
  });
});
