// Step 42: the weekly metrics brief on made-up weeks. What must hold: a quiet
// week is quiet, a cost jump is the move that matters, a missing number is never
// a zero, money stays exact, two currencies are never summed, and no customer
// name, company id, worker id or model name reaches the text.

import { describe, expect, it } from "vitest";
import { money, type Money } from "../../src/core/money.js";
import {
  BriefError,
  buildWeeklyBrief,
  type BriefMetric,
  type BriefMetricId,
  type ContributionSnapshot,
  formatWeeklyBrief,
  type FunnelCounts,
  type WeeklyBriefInput,
} from "../../src/operations/weekly-brief.js";
import { contributionOf, type FxRate } from "../../src/reports/contribution.js";
import type { UsageRow } from "../../src/usage/usage.js";

let counter = 0;
function usage(overrides: Partial<UsageRow> = {}): UsageRow {
  counter += 1;
  return {
    id: `u-${counter}`,
    companyId: "company-a",
    jobId: `job-${counter}`,
    kind: "close",
    model: "test-model",
    tokensIn: 100,
    tokensOut: 50,
    costMicroUsd: 1000,
    reviewMinutes: 1,
    outcome: "accepted",
    at: "2026-12-15T09:00:00Z",
    ...overrides,
  };
}

const noFunnel: FunnelCounts = { firstContact: 0, reply: 0, call: 0, pilot: 0, paying: 0 };

function snapshot(revenue: Money[] = [], directCost = 0n, totalCost = directCost, fx?: FxRate): ContributionSnapshot {
  return {
    month: "2026-12",
    revenue,
    contributionI: contributionOf(revenue, directCost, fx),
    contributionII: contributionOf(revenue, totalCost, fx),
    ...(fx === undefined ? {} : { fx }),
  };
}

function briefInput(overrides: Partial<WeeklyBriefInput> = {}): WeeklyBriefInput {
  return {
    weekOf: "2026-12-14",
    now: new Date("2026-12-21T08:00:00Z"),
    usage: [],
    contribution: snapshot(),
    funnel: noFunnel,
    ...overrides,
  };
}

function metric(brief: ReturnType<typeof buildWeeklyBrief>, id: BriefMetricId): BriefMetric {
  const found = brief.metrics.find((candidate) => candidate.id === id);
  if (found === undefined) throw new Error(`No metric ${id}`);
  return found;
}

describe("the weekly metrics brief", () => {
  it("keeps a quiet week quiet, and never turns a missing number into zero", () => {
    const brief = buildWeeklyBrief(briefInput());

    expect(brief.quiet).toBe(true);
    expect(brief.exceptions).toEqual([]);
    expect(brief.movedMost).toBeNull();
    expect(brief.startedFromZero).toEqual([]);
    expect(brief.hasPreviousWeek).toBe(false);
    expect(brief.usageRows).toBe(0);

    // No jobs: cost per job is unknown, not USD 0.
    const cost = metric(brief, "cost-per-job");
    expect(cost.value).toBeNull();
    expect(cost.display).toBeNull();
    expect(cost.note).toContain("no jobs");

    // Nothing judged: autonomy is unknown, not 0%.
    const autonomy = metric(brief, "verified-autonomy");
    expect(autonomy.value).toBeNull();
    expect(autonomy.display).toBeNull();
    expect(autonomy.note).toContain("no judged work");

    const text = formatWeeklyBrief(brief);
    expect(text).toContain("Exceptions: none - a quiet week");
    expect(text).toContain("Moved most: no previous week to compare yet.");
  });

  it("names the cost jump as the move that matters, and raises it as an exception", () => {
    const brief = buildWeeklyBrief(
      briefInput({
        usage: [usage({ jobId: "job-new", costMicroUsd: 3000, at: "2026-12-16T09:00:00Z" })],
        previousUsage: [usage({ jobId: "job-old", costMicroUsd: 1000, at: "2026-12-08T09:00:00Z" })],
        contribution: snapshot(),
        previousContribution: snapshot(),
      }),
    );

    const cost = metric(brief, "cost-per-job");
    expect(cost.value).toBe(3000n);
    expect(cost.previous).toBe(1000n);
    expect(cost.changeBps).toBe(20_000n);
    expect(cost.direction).toBe("up");
    expect(cost.improved).toBe(false); // a higher cost is worse

    expect(brief.movedMost?.id).toBe("cost-per-job");
    expect(brief.quiet).toBe(false);
    expect(brief.exceptions.map((exception) => exception.id)).toContain("cost-per-job-jump");

    const text = formatWeeklyBrief(brief);
    expect(text).toContain("Cost per job is 3.0x last week's");
    expect(text).toContain("(worse)");
  });

  it("reports a metric with no judged calls as missing, with its reason", () => {
    const pending = usage({ outcome: "pending", costMicroUsd: 500 });
    const brief = buildWeeklyBrief(briefInput({ usage: [pending], previousUsage: [{ ...pending, id: "u-prev" }] }));

    // Nothing moved: equal weeks do not crown an arbitrary 0% metric.
    expect(brief.movedMost).toBeNull();

    const autonomy = metric(brief, "verified-autonomy");
    expect(autonomy.value).toBeNull();
    expect(autonomy.display).toBeNull();
    expect(autonomy.note).toBe("no judged work yet (accepted or corrected)");

    // One job at 500 micro-USD: a real number, so it is shown.
    expect(metric(brief, "cost-per-job").value).toBe(500n);

    expect(formatWeeklyBrief(brief)).toContain("Verified autonomy      no data (no judged work yet (accepted or corrected))");
  });

  it("computes cost per job exactly in micro-USD, rounded once", () => {
    const brief = buildWeeklyBrief(
      briefInput({
        usage: [
          usage({ jobId: "j1", costMicroUsd: 333 }),
          usage({ jobId: "j2", costMicroUsd: 333 }),
          usage({ jobId: "j3", costMicroUsd: 334 }),
        ],
      }),
    );

    // 1000 micro-USD over 3 jobs is 333.33..., rounded to 333.
    const cost = metric(brief, "cost-per-job");
    expect(cost.value).toBe(333n);
    expect(cost.display).toBe("USD 0.000333");
  });

  it("shows a second currency beside the USD number and never sums them", () => {
    const revenue = [money("2500.00", "PKR")];

    // No FX rate: the USD part is shown, PKR is shown, and no single number is claimed.
    const unconverted = buildWeeklyBrief(briefInput({ contribution: snapshot(revenue, 5_000_000n) }));
    const contribution = metric(unconverted, "contribution-i");
    expect(contribution.value).toBe(-5_000_000n);
    expect(contribution.display).toContain("PKR 2500.00");
    expect(contribution.display).toContain("USD -5.00");
    expect(contribution.display).toContain("no single USD number");
    expect(contribution.changeBps).toBeNull();
    expect(unconverted.exceptions.map((exception) => exception.id)).not.toContain("contribution-below-floor");

    // With the founder's stated rate, the number is complete and the floor applies.
    const fx: FxRate = { pkrPerUsd: "280", source: "test rate" };
    const converted = buildWeeklyBrief(briefInput({ contribution: snapshot(revenue, 10_000_000n, 10_000_000n, fx) }));
    const convertedContribution = metric(converted, "contribution-i");
    expect(convertedContribution.changeBps).toBeNull();
    expect(converted.exceptions.map((exception) => exception.id)).toContain("contribution-below-floor");
  });

  it("never puts a customer name, company id, worker id or model name in the brief", () => {
    const rows = [
      usage({ companyId: "Acme-Shop", workerId: "worker-secret", model: "model-secret", jobId: "job-secret" }),
      usage({ companyId: "Beta-Shop", workerId: "worker-secret", model: "model-secret", jobId: "job-secret-2", outcome: "corrected", costMicroUsd: 2000 }),
    ];
    const brief = buildWeeklyBrief(
      briefInput({
        usage: rows,
        previousUsage: [],
        funnel: { ...noFunnel, paying: 1 },
        previousFunnel: noFunnel,
      }),
    );

    const text = formatWeeklyBrief(brief);
    for (const secret of ["Acme-Shop", "Beta-Shop", "worker-secret", "model-secret", "job-secret", "company-"]) {
      expect(text).not.toContain(secret);
    }

    // Paying went 0 -> 1: listed apart, with no invented percentage.
    expect(brief.startedFromZero.map((started) => started.id)).toContain("paying-shops");
    expect(metric(brief, "paying-shops").changeBps).toBeNull();
    expect(text).toContain("New from zero:");
    expect(text).toContain("Paying shops 1");
  });

  it("applies the founder's autonomy floor only once enough calls are judged", () => {
    const rows = [
      ...Array.from({ length: 4 }, () => usage({ outcome: "accepted" })),
      usage({ outcome: "corrected" }),
    ];

    const below = buildWeeklyBrief(briefInput({ usage: rows, thresholds: { autonomyFloorBps: 8500n } }));
    expect(metric(below, "verified-autonomy").value).toBe(8000n);
    expect(below.exceptions.map((exception) => exception.id)).toContain("autonomy-below-floor");

    const tooFew = buildWeeklyBrief(briefInput({ usage: rows, thresholds: { autonomyFloorBps: 8500n, minJudgedForAutonomy: 6 } }));
    expect(tooFew.exceptions).toEqual([]);
  });

  it("refuses a week that is not a Monday, and a funnel count that is not a whole count", () => {
    expect(() => buildWeeklyBrief(briefInput({ weekOf: "2026-12-15" }))).toThrow(BriefError);
    expect(() => buildWeeklyBrief(briefInput({ funnel: { ...noFunnel, paying: -1 } }))).toThrow(BriefError);
    expect(() => buildWeeklyBrief(briefInput({ funnel: { ...noFunnel, reply: 1.5 } }))).toThrow(BriefError);
  });
});
