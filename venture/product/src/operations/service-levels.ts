// Step 35: service levels measured from usage rows, with alerts on symptoms only.
//
// A service level is a promise about a job a customer cares about; a symptom alert
// fires on what the customer would feel (a late close, an approval stuck, a cost
// jump), never on every internal error. The evaluator is a pure function over usage
// rows, so it is tested with made-up months and can't read a customer's data by
// accident.

import type { UsageRow } from "../usage/usage.js";

export const DAY_MS = 24 * 60 * 60 * 1000;
/** An approval is answered "within a day" when its review took at most this long. */
export const APPROVAL_DAY_MINUTES = 24 * 60;
export const FIFTH_WORKING_DAY = 5;
export const DEFAULT_COST_JUMP_RATIO = 1.5;
export const DEFAULT_RECENT_JOBS = 5;
/** A cost jump needs at least this many earlier jobs to have a baseline. */
export const MIN_JOBS_FOR_COST_BASELINE = 3;

export type SymptomId = "closes-running-late" | "approvals-failing" | "cost-per-job-jump";

export type Symptom = {
  id: SymptomId;
  severity: "warn" | "page";
  message: string;
  evidence: Record<string, number | string>;
};

export type ServiceLevelReport = {
  asOf: string;
  closes: {
    jobs: number;
    onTime: number;
    late: number;
    onTimeShare: number | null;
    lateJobIds: string[];
  };
  approvals: {
    rows: number;
    answered: number;
    withinADay: number;
    withinADayShare: number | null;
    pendingOverADay: number;
    slow: number;
  };
  cost: {
    closeJobs: number;
    perJobMicroUsd: number | null;
    recentJobs: number;
    recentPerJobMicroUsd: number | null;
    baselineJobs: number;
    baselinePerJobMicroUsd: number | null;
    jumpRatio: number | null;
  };
  symptoms: Symptom[];
};

export type ServiceLevelOptions = {
  /** Public holidays as YYYY-MM-DD; a working day is Monday to Friday and not a holiday. */
  holidays?: string[];
  /** A cost jump alerts at this ratio between recent and baseline cost per job. */
  costJumpRatio?: number;
  /** How many finished closes count as "recent" for the cost baseline. */
  recentJobs?: number;
};

/** The promises, as a customer would read them. The thresholds are in evaluateServiceLevels. */
export const SERVICE_LEVELS = [
  {
    id: "closes-by-fifth-working-day",
    promise: "A close finishes by the fifth working day of its month.",
    measure: "Close jobs in usage rows, finished (last row) on or before the fifth working day.",
    alertedBy: "closes-running-late",
  },
  {
    id: "approvals-within-a-day",
    promise: "An approval is answered within a day.",
    measure: "Review rows in usage rows: review minutes, and approvals still pending after a day.",
    alertedBy: "approvals-failing",
  },
  {
    id: "cost-per-close-steady",
    promise: "A close costs about what the last ones cost.",
    measure: "Sum of costMicroUsd per close job, the recent few against the earlier median.",
    alertedBy: "cost-per-job-jump",
  },
] as const satisfies ReadonlyArray<{ id: string; promise: string; measure: string; alertedBy: SymptomId }>;

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function utcKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isWorkingDay(date: Date, holidays: ReadonlySet<string> = new Set()): boolean {
  const day = date.getUTCDay();
  return day !== 0 && day !== 6 && !holidays.has(utcKey(date));
}

/** The fifth working day of a month (Monday to Friday, minus the holidays given). */
export function fifthWorkingDay(year: number, monthIndex: number, holidays: readonly string[] = []): Date {
  const holidaySet = new Set(holidays);
  const working: Date[] = [];
  for (let day = 1; day <= 31; day += 1) {
    const date = new Date(Date.UTC(year, monthIndex, day));
    if (date.getUTCMonth() !== monthIndex) break;
    if (isWorkingDay(date, holidaySet)) working.push(date);
    if (working.length === FIFTH_WORKING_DAY) break;
  }
  if (working.length < FIFTH_WORKING_DAY) throw new Error("That month has fewer than five working days.");
  return working[FIFTH_WORKING_DAY - 1]!;
}

export function endOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[middle - 1]! + sorted[middle]!) / 2) : sorted[middle]!;
}

type CloseJob = { jobId: string; firstAt: Date; lastAt: Date; costMicroUsd: number };

function closeJobs(rows: readonly UsageRow[]): CloseJob[] {
  const jobs = new Map<string, CloseJob>();
  for (const row of rows) {
    if (row.kind !== "close") continue;
    const at = new Date(row.at);
    const job = jobs.get(row.jobId);
    if (!job) {
      jobs.set(row.jobId, { jobId: row.jobId, firstAt: at, lastAt: at, costMicroUsd: row.costMicroUsd });
    } else {
      if (at < job.firstAt) job.firstAt = at;
      if (at > job.lastAt) job.lastAt = at;
      job.costMicroUsd += row.costMicroUsd;
    }
  }
  return [...jobs.values()].sort((left, right) => left.lastAt.getTime() - right.lastAt.getTime());
}

export function evaluateServiceLevels(rows: readonly UsageRow[], now: Date, options: ServiceLevelOptions = {}): ServiceLevelReport {
  const holidays = options.holidays ?? [];
  const jobs = closeJobs(rows);

  // 1. Closes by the fifth working day. The books period is not in a usage row,
  // so the month of the close's first row stands in for it.
  const lateJobIds: string[] = [];
  let onTime = 0;
  for (const job of jobs) {
    const due = endOfUtcDay(fifthWorkingDay(job.firstAt.getUTCFullYear(), job.firstAt.getUTCMonth(), holidays));
    if (job.lastAt <= due) onTime += 1;
    else lateJobIds.push(job.jobId);
  }
  const onTimeShare = jobs.length === 0 ? null : round(onTime / jobs.length, 3);

  // 2. Approvals answered within a day.
  const reviewRows = rows.filter((row) => row.kind === "review");
  const answered = reviewRows.filter((row) => row.outcome !== "pending");
  const withinADay = answered.filter((row) => row.reviewMinutes <= APPROVAL_DAY_MINUTES).length;
  const slow = answered.filter((row) => row.reviewMinutes > APPROVAL_DAY_MINUTES).length;
  const pendingOverADay = reviewRows.filter((row) => row.outcome === "pending" && now.getTime() - new Date(row.at).getTime() > DAY_MS).length;
  const withinADayShare = answered.length === 0 ? null : round(withinADay / answered.length, 3);

  // 3. Cost per close, the recent few against the earlier median.
  const costs = jobs.map((job) => job.costMicroUsd);
  const recent = Math.min(options.recentJobs ?? DEFAULT_RECENT_JOBS, Math.max(0, costs.length - MIN_JOBS_FOR_COST_BASELINE));
  const baselineCosts = recent > 0 ? costs.slice(0, costs.length - recent) : costs;
  const recentCosts = recent > 0 ? costs.slice(costs.length - recent) : [];
  const baselinePerJob = median(baselineCosts);
  const recentPerJob = recentCosts.length === 0 ? null : Math.round(recentCosts.reduce((sum, value) => sum + value, 0) / recentCosts.length);
  const perJob = costs.length === 0 ? null : Math.round(costs.reduce((sum, value) => sum + value, 0) / costs.length);
  const jumpRatio = baselinePerJob !== null && baselinePerJob > 0 && recentPerJob !== null ? round(recentPerJob / baselinePerJob, 2) : null;

  const symptoms: Symptom[] = [];
  if (lateJobIds.length > 0) {
    symptoms.push({
      id: "closes-running-late",
      severity: lateJobIds.length >= 3 ? "page" : "warn",
      message: `${lateJobIds.length} close(s) finished after the fifth working day of their month.`,
      evidence: { lateCloses: lateJobIds.length, firstLateJob: lateJobIds[0] ?? "" },
    });
  }
  const approvalsFailing = pendingOverADay > 0 || (answered.length >= 5 && withinADayShare !== null && withinADayShare < 0.8);
  if (approvalsFailing) {
    symptoms.push({
      id: "approvals-failing",
      severity: pendingOverADay >= 3 ? "page" : "warn",
      message:
        pendingOverADay > 0
          ? `${pendingOverADay} approval(s) have waited more than a day for an answer.`
          : `${slow} of ${answered.length} answered approvals took more than a day.`,
      evidence: { pendingOverADay, answered: answered.length, withinADay, slow },
    });
  }
  const jumpRatioLimit = options.costJumpRatio ?? DEFAULT_COST_JUMP_RATIO;
  if (jumpRatio !== null && jumpRatio >= jumpRatioLimit && recentCosts.length >= MIN_JOBS_FOR_COST_BASELINE) {
    symptoms.push({
      id: "cost-per-job-jump",
      severity: "warn",
      message: `Cost per close is ${jumpRatio}x its earlier median.`,
      evidence: { jumpRatio, recentPerJobMicroUsd: recentPerJob ?? 0, baselinePerJobMicroUsd: baselinePerJob ?? 0 },
    });
  }

  return {
    asOf: now.toISOString(),
    closes: { jobs: jobs.length, onTime, late: lateJobIds.length, onTimeShare, lateJobIds },
    approvals: { rows: reviewRows.length, answered: answered.length, withinADay, withinADayShare, pendingOverADay, slow },
    cost: {
      closeJobs: costs.length,
      perJobMicroUsd: perJob,
      recentJobs: recentCosts.length,
      recentPerJobMicroUsd: recentPerJob,
      baselineJobs: baselineCosts.length,
      baselinePerJobMicroUsd: baselinePerJob,
      jumpRatio,
    },
    symptoms,
  };
}

export function formatServiceLevels(report: ServiceLevelReport): string {
  const share = (part: number, whole: number): string => (whole === 0 ? "no data" : `${part} of ${whole} (${((part / whole) * 100).toFixed(1)}%)`);
  const microUsd = (value: number | null): string => (value === null ? "no data" : `$${(value / 1_000_000).toFixed(4)}`);
  const lines = [
    `Service levels, as of ${report.asOf}`,
    `Closes on time: ${share(report.closes.onTime, report.closes.jobs)} (${report.closes.late} late)`,
    `Approvals answered within a day: ${share(report.approvals.withinADay, report.approvals.answered)} (${report.approvals.pendingOverADay} still waiting over a day)`,
    `Cost per close: ${microUsd(report.cost.perJobMicroUsd)}${
      report.cost.jumpRatio === null
        ? ""
        : ` (recent ${microUsd(report.cost.recentPerJobMicroUsd)} vs baseline ${microUsd(report.cost.baselinePerJobMicroUsd)}, ${report.cost.jumpRatio}x)`
    }`,
    `Symptoms: ${report.symptoms.length}`,
  ];
  for (const symptom of report.symptoms) lines.push(`  [${symptom.severity}] ${symptom.id}: ${symptom.message}`);
  return lines.join("\n");
}
