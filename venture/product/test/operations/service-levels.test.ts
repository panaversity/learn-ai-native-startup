// Step 35: the service-level evaluator on made-up usage rows. A late close and a
// cost jump raise the right symptom; a healthy month raises none.

import { describe, expect, it } from "vitest";
import { evaluateServiceLevels, fifthWorkingDay, formatServiceLevels } from "../../src/operations/service-levels.js";
import type { UsageRow } from "../../src/usage/usage.js";

let nextId = 0;
function base(jobId: string, at: string): UsageRow {
  nextId += 1;
  return {
    id: `u-${nextId}`,
    companyId: "company-a",
    jobId,
    kind: "close",
    model: "test-model",
    tokensIn: 100,
    tokensOut: 50,
    costMicroUsd: 1000,
    reviewMinutes: 1,
    outcome: "accepted",
    at,
  };
}

function closeRow(jobId: string, at: string, costMicroUsd = 1000): UsageRow {
  return { ...base(jobId, at), costMicroUsd };
}

function reviewRow(at: string, reviewMinutes: number, outcome: UsageRow["outcome"] = "accepted"): UsageRow {
  return { ...base(`review-${(nextId += 1)}`, at), kind: "review", reviewMinutes, outcome, costMicroUsd: 0 };
}

const NOW = new Date("2026-12-20T00:00:00Z");

describe("service levels from usage rows", () => {
  it("raises a late-close symptom when a close finishes after the fifth working day", () => {
    // December 2026's fifth working day is Monday 7 December.
    const rows = [
      ...Array.from({ length: 7 }, (_, index) => closeRow(`job-on-time-${index}`, "2026-12-02T09:00:00Z")),
      closeRow("job-on-the-day", "2026-12-07T23:00:00Z"),
      closeRow("job-late", "2026-12-02T09:00:00Z"),
      closeRow("job-late", "2026-12-08T09:00:00Z"),
    ];
    const report = evaluateServiceLevels(rows, NOW);
    expect(report.closes.jobs).toBe(9);
    expect(report.closes.late).toBe(1);
    expect(report.closes.lateJobIds).toEqual(["job-late"]);
    expect(report.closes.onTimeShare).toBe(0.889);
    expect(report.symptoms.map((symptom) => symptom.id)).toEqual(["closes-running-late"]);
    expect(report.symptoms[0]?.severity).toBe("warn");
  });

  it("raises a cost-jump symptom when the recent closes cost more", () => {
    const rows = [
      ...Array.from({ length: 3 }, (_, index) => closeRow(`job-old-${index}`, `2026-12-02T09:0${index}:00Z`, 1000)),
      ...Array.from({ length: 5 }, (_, index) => closeRow(`job-new-${index}`, `2026-12-02T10:0${index}:00Z`, 3000)),
    ];
    const report = evaluateServiceLevels(rows, NOW);
    expect(report.cost.perJobMicroUsd).toBe(2250);
    expect(report.cost.baselinePerJobMicroUsd).toBe(1000);
    expect(report.cost.recentPerJobMicroUsd).toBe(3000);
    expect(report.cost.jumpRatio).toBe(3);
    expect(report.symptoms.map((symptom) => symptom.id)).toEqual(["cost-per-job-jump"]);
  });

  it("raises an approval symptom when an approval waits more than a day", () => {
    const report = evaluateServiceLevels([reviewRow("2026-12-18T09:00:00Z", 0, "pending")], NOW);
    expect(report.approvals.pendingOverADay).toBe(1);
    expect(report.symptoms.map((symptom) => symptom.id)).toEqual(["approvals-failing"]);
  });

  it("raises no symptom in a healthy month", () => {
    const rows = [
      ...Array.from({ length: 8 }, (_, index) => closeRow(`job-${index}`, `2026-12-02T09:0${index}:00Z`, 1000)),
      ...Array.from({ length: 5 }, (_, index) => reviewRow(`2026-12-02T11:0${index}:00Z`, 30)),
    ];
    const report = evaluateServiceLevels(rows, NOW);
    expect(report.symptoms).toEqual([]);
    expect(report.closes.onTimeShare).toBe(1);
    expect(report.approvals.withinADayShare).toBe(1);
    expect(report.cost.jumpRatio).toBe(1);
    expect(formatServiceLevels(report)).toContain("Closes on time: 8 of 8 (100.0%)");
    expect(formatServiceLevels(report)).toContain("Symptoms: 0");
  });

  it("counts the fifth working day around weekends and holidays", () => {
    const key = (date: Date) => date.toISOString().slice(0, 10);
    expect(key(fifthWorkingDay(2026, 11))).toBe("2026-12-07"); // 1, 2, 3, 4 December are Tue-Fri
    expect(key(fifthWorkingDay(2026, 11, ["2026-12-07"]))).toBe("2026-12-08");
  });
});
