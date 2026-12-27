// Step 25: usage rows with one correlation id per job, tenant-scoped, and the
// weekly report on fifty made-up jobs.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { memoryUsageStore, recordUsage, readOwnUsage, usageInputSchema, verifiedAutonomyRate, type UsageRow } from "../../src/usage/usage.js";
import { weeklyReport } from "../../src/usage/weekly-report.js";
import { reportFromJson } from "../../scripts/weekly-report.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };
const now = () => new Date("2026-12-20T10:00:00Z");

const base = {
  kind: "close" as const,
  model: "test-model",
  tokensIn: 100,
  tokensOut: 50,
  costMicroUsd: 1000,
  reviewMinutes: 1,
  outcome: "pending" as const,
};

function madeUpFifty(): UsageRow[] {
  // First jobs all on Monday 2 November 2026 (one cohort). Each row is one job.
  const rows: UsageRow[] = [];
  const add = (companyId: string, day: number) => {
    const index = rows.length;
    rows.push({
      id: `u-${index}`,
      companyId,
      jobId: `job-${index}`,
      kind: "close",
      model: "test-model",
      tokensIn: 100,
      tokensOut: 50,
      costMicroUsd: 1000,
      reviewMinutes: 1,
      outcome: index < 40 ? "accepted" : index < 45 ? "corrected" : "pending",
      at: new Date(Date.UTC(2026, 10, 2 + day)).toISOString(),
    });
  };
  add("company-a", 0);
  add("company-a", 7);
  add("company-a", 30);
  add("company-b", 0);
  add("company-b", 3);
  add("company-c", 0);
  add("company-c", 8);
  while (rows.length < 50) add("company-a", 1);
  return rows;
}

describe("usage rows", () => {
  it("writes exactly one row per model call, all sharing the job's one correlation id", async () => {
    const store = memoryUsageStore();
    const jobId = "job-one";
    await recordUsage(ownerA, { ...base, jobId, kind: "categorize" }, store, now);
    await recordUsage(ownerA, { ...base, jobId, kind: "answer" }, store, now);
    const rows = await readOwnUsage(ownerA, store);
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row) => row.jobId))).toEqual(new Set([jobId]));
  });

  it("lets a company read only its own rows", async () => {
    const store = memoryUsageStore();
    await recordUsage(ownerA, { ...base, jobId: "job-a" }, store, now);
    await recordUsage(ownerB, { ...base, jobId: "job-b" }, store, now);
    expect((await readOwnUsage(ownerA, store)).map((row) => row.jobId)).toEqual(["job-a"]);
    expect((await readOwnUsage(ownerB, store)).map((row) => row.jobId)).toEqual(["job-b"]);
  });

  it("refuses a company id in what a caller may record (the caller decides the company)", () => {
    const result = usageInputSchema.safeParse({ ...base, jobId: "job-x", companyId: "company-b" });
    expect(result.success).toBe(false);
  });

  it("computes the verified autonomy rate from judged work only (130 of 200 accepted is 65 percent)", () => {
    const rows = [
      ...Array.from({ length: 130 }, (_, index): UsageRow => ({ id: `a-${index}`, companyId: "company-a", jobId: `j-${index}`, kind: "close", model: "m", tokensIn: 0, tokensOut: 0, costMicroUsd: 0, reviewMinutes: 0, outcome: "accepted", at: "2026-11-02T00:00:00Z" })),
      ...Array.from({ length: 70 }, (_, index): UsageRow => ({ id: `c-${index}`, companyId: "company-a", jobId: `j-${index}`, kind: "close", model: "m", tokensIn: 0, tokensOut: 0, costMicroUsd: 0, reviewMinutes: 0, outcome: "corrected", at: "2026-11-02T00:00:00Z" })),
    ];
    expect(verifiedAutonomyRate(rows)).toBe(65);
  });
});

describe("the weekly report on fifty made-up jobs", () => {
  it("reports companies, jobs, cost per job, the accepted share and weekly cohorts", () => {
    const report = weeklyReport(madeUpFifty(), new Date("2026-12-20T10:00:00Z"));
    expect(report.activeCompanies).toBe(3);
    expect(report.jobs).toBe(50);
    expect(report.costPerJobMicroUsd).toBe(1000);
    expect(report.acceptedShare).toBe(88.9); // 40 accepted of 45 judged; pending is not judged
    expect(report.cohorts).toEqual([{ firstWeek: "2026-W45", companies: 3, day7: 2, day30: 1 }]);
  });

  it("says plainly when nothing is judged yet, and prints the report", () => {
    const rows = madeUpFifty().map((row) => ({ ...row, outcome: "pending" as const }));
    const report = weeklyReport(rows, new Date("2026-12-20T10:00:00Z"));
    expect(report.acceptedShare).toBeNull();
    const text = reportFromJson(JSON.stringify(madeUpFifty()), new Date("2026-12-20T10:00:00Z"));
    expect(text).toContain("Accepted without correction: 88.9%");
    expect(text).toContain("2026-W45");
  });
});
