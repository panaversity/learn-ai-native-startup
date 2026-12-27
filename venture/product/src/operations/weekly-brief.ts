// Step 42: the weekly metrics brief, a pure function over one week's usage rows,
// the contribution statement's lines and the funnel. It shows the few numbers
// that matter, the one that moved most and anything over a threshold, so a Cron
// Trigger can deliver it every Monday without the founder.
//
// The rules that shape it:
// - It reads nothing: the caller passes rows already read under the company's
//   row-level security, or by an audited service identity. It never sees a store.
// - Its output holds no customer name and no company id: every figure is an
//   aggregate, and the only strings are labels, formatted amounts and dates.
// - Money is exact: micro-USD as bigint, using the step 36 helpers, never a float.
// - A number with no data is null and says why. It is never shown as zero.
// - A week-on-week move is a relative change in basis points of last week's value,
//   measured with bigint arithmetic, and only when both weeks are comparable.

import { formatMoney, type Money } from "../core/money.js";
import {
  type Contribution,
  decimalFraction,
  type Fraction,
  type FxRate,
  formatContribution,
  formatMicroUsd,
  type MicroUsd,
  microUsd,
  type MonthlyStatement,
  roundFraction,
} from "../reports/contribution.js";
import { type UsageRow, usageRowSchema } from "../usage/usage.js";
import { weeklyReport } from "../usage/weekly-report.js";

/** A brief input that cannot be trusted; named so a test can see it. */
export class BriefError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BriefError";
  }
}

// ---------------------------------------------------------------------------
// The inputs
// ---------------------------------------------------------------------------

export type BriefUnit = "count" | "micro-usd" | "basis-points";
export type BriefDirection = "up" | "down" | "flat";

/** The funnel stages in venture/docs/funnel.md, in their order. */
export const FUNNEL_STAGES = ["firstContact", "reply", "call", "pilot", "paying"] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number];
export type FunnelCounts = Record<FunnelStage, number>;

/**
 * What the brief needs from the contribution statement: its month, its revenue
 * lines and its two contribution lines. `contributionSnapshot(statement)` takes
 * them from a MonthlyStatement built by buildContributionStatement.
 */
export type ContributionSnapshot = {
  month: string;
  revenue: Money[];
  contributionI: Contribution;
  contributionII: Contribution;
  /** The rate the founder stated, when the statement was converted. */
  fx?: FxRate;
};

export function contributionSnapshot(statement: MonthlyStatement): ContributionSnapshot {
  return {
    month: statement.month,
    revenue: statement.totals.revenue,
    contributionI: statement.totals.contributionI,
    contributionII: statement.totals.contributionII,
    ...(statement.fx === undefined ? {} : { fx: statement.fx }),
  };
}

export type BriefThresholds = {
  /**
   * Contribution I below this many micro-USD is an exception. The default is 0:
   * a week that loses money is never a quiet week.
   */
  contributionIFloorMicroUsd?: bigint;
  /**
   * Cost per job at or above this multiple of last week's is an exception.
   * The default is 3/2, the step 35 cost-jump default.
   */
  costJump?: Fraction;
  /**
   * Verified autonomy below this many basis points is an exception, once at
   * least minJudgedForAutonomy calls are judged. No default: metrics.md leaves
   * the autonomy target open until the first month is measured.
   */
  autonomyFloorBps?: bigint;
  /** Judged calls needed before the autonomy floor applies. Default 5, the step 35 rule. */
  minJudgedForAutonomy?: number;
};

export type WeeklyBriefInput = {
  /** The Monday of the week covered, YYYY-MM-DD. */
  weekOf: string;
  /** When the brief is built; it becomes asOf. */
  now: Date;
  /** This week's usage rows, already read under the tenant's walls. */
  usage: UsageRow[];
  /** Last week's rows, for the week-on-week move; omit on the first brief. */
  previousUsage?: UsageRow[];
  contribution: ContributionSnapshot;
  /** Last Monday's statement, when there is one. */
  previousContribution?: ContributionSnapshot;
  /** The funnel counts from venture/docs/funnel.md; a blank stage is 0, not a guess. */
  funnel: FunnelCounts;
  previousFunnel?: FunnelCounts;
  thresholds?: BriefThresholds;
};

// ---------------------------------------------------------------------------
// The output
// ---------------------------------------------------------------------------

export type BriefMetricId =
  | "companies-with-work"
  | "jobs"
  | "verified-autonomy"
  | "cost-per-job"
  | "contribution-i"
  | "contribution-ii"
  | "pilot-shops"
  | "paying-shops";

export type BriefMetric = {
  id: BriefMetricId;
  label: string;
  unit: BriefUnit;
  betterWhen: "higher" | "lower";
  /** null when the week has no data for it; never a made-up zero. */
  value: bigint | null;
  display: string | null;
  previous: bigint | null;
  previousDisplay: string | null;
  /** Relative change in basis points of last week's value; null with no baseline. */
  changeBps: bigint | null;
  direction: BriefDirection | null;
  improved: boolean | null;
  note?: string;
};

export type BriefExceptionId = "contribution-below-floor" | "cost-per-job-jump" | "autonomy-below-floor";

export type BriefException = {
  id: BriefExceptionId;
  severity: "warn" | "page";
  message: string;
  evidence: Record<string, string>;
};

export type WeeklyBrief = {
  weekOf: string;
  asOf: string;
  usageRows: number;
  hasPreviousWeek: boolean;
  contribution: {
    month: string;
    revenue: Money[];
    /** Whether Contribution I's single number holds every currency (no PKR left out). */
    contributionIComplete: boolean;
    contributionIIComplete: boolean;
  };
  /** The few numbers that matter, in a fixed order. */
  metrics: BriefMetric[];
  /** The largest relative move on a real baseline, or null. */
  movedMost: BriefMetric | null;
  /** Metrics that were zero last week and are not now: no percentage is invented for them. */
  startedFromZero: BriefMetric[];
  exceptions: BriefException[];
  quiet: boolean;
};

// ---------------------------------------------------------------------------
// Exact display
// ---------------------------------------------------------------------------

/** Basis points as a percentage: 8120n -> "81.2%". Exact, no float. */
export function formatBps(bps: bigint): string {
  const negative = bps < 0n;
  const absolute = negative ? -bps : bps;
  const whole = absolute / 100n;
  const rest = (absolute % 100n).toString().padStart(2, "0").replace(/0$/, "");
  return `${negative ? "-" : ""}${whole}${rest === "" ? "" : `.${rest}`}%`;
}

/** Tenths as a multiple: 30n -> "3.0". Used for a cost ratio, never for money. */
function formatTenths(tenths: bigint): string {
  const negative = tenths < 0n;
  const absolute = negative ? -tenths : tenths;
  return `${negative ? "-" : ""}${absolute / 10n}.${absolute % 10n}`;
}

function formatChange(bps: bigint): string {
  return bps === 0n ? "0%" : `${bps > 0n ? "+" : ""}${formatBps(bps)}`;
}

function displayOf(value: bigint, unit: BriefUnit): string {
  if (unit === "micro-usd") return formatMicroUsd(value);
  if (unit === "basis-points") return formatBps(value);
  return String(value);
}

// ---------------------------------------------------------------------------
// Small exact helpers
// ---------------------------------------------------------------------------

/** The weekly report's percent (one decimal) as exact basis points: 81.2 -> 8120n. */
function autonomyBps(share: number | null): bigint | null {
  if (share === null) return null;
  const exact = decimalFraction(String(share));
  return roundFraction({ numerator: exact.numerator * 100n, denominator: exact.denominator });
}

/** The cost of one job, exactly: total micro-USD over the job count, rounded once. */
function costPerJobOf(rows: readonly UsageRow[], jobs: number): bigint | null {
  if (jobs === 0) return null;
  const total = rows.reduce((sum, row) => sum + microUsd(row.costMicroUsd), 0n);
  return roundFraction({ numerator: total, denominator: BigInt(jobs) });
}

/**
 * The one USD number a Contribution really has. When a non-USD currency is
 * present and no FX rate was given, the number is the USD part only: incomplete,
 * shown with its other currency but never summed into it.
 */
function contributionNumber(contribution: Contribution): { micro: MicroUsd; complete: boolean } {
  const otherCurrency = contribution.byCurrency.some((amount) => amount.currency !== "USD");
  return {
    micro: contribution.convertedUsdMicro ?? contribution.usdMicro,
    complete: contribution.convertedUsdMicro !== undefined || !otherCurrency,
  };
}

type MetricSpec = {
  id: BriefMetricId;
  label: string;
  unit: BriefUnit;
  betterWhen: "higher" | "lower";
  value: bigint | null;
  previous?: bigint | null;
  /** False when the two weeks are not the same kind of number (a currency left out). */
  comparable?: boolean;
  displayText?: string;
  previousText?: string;
  note?: string;
};

function metricOf(spec: MetricSpec): BriefMetric {
  const previous = spec.previous ?? null;
  const comparable = spec.comparable ?? true;
  const display = spec.value === null ? null : (spec.displayText ?? displayOf(spec.value, spec.unit));
  const previousDisplay = previous === null ? null : (spec.previousText ?? displayOf(previous, spec.unit));
  let changeBps: bigint | null = null;
  let direction: BriefDirection | null = null;
  let improved: boolean | null = null;

  if (spec.value !== null && previous !== null && comparable) {
    if (previous === 0n) {
      // No percentage is invented from a zero baseline; the brief lists it apart.
      direction = spec.value === 0n ? "flat" : spec.value > 0n ? "up" : "down";
    } else {
      changeBps = roundFraction({
        numerator: (spec.value - previous) * 10_000n,
        denominator: previous < 0n ? -previous : previous,
      });
      direction = changeBps === 0n ? "flat" : changeBps > 0n ? "up" : "down";
      improved = changeBps === 0n ? null : spec.betterWhen === "higher" ? changeBps > 0n : changeBps < 0n;
    }
  }

  return {
    id: spec.id,
    label: spec.label,
    unit: spec.unit,
    betterWhen: spec.betterWhen,
    value: spec.value,
    display,
    previous,
    previousDisplay,
    changeBps,
    direction,
    improved,
    ...(spec.note === undefined ? {} : { note: spec.note }),
  };
}

// ---------------------------------------------------------------------------
// Checking the input
// ---------------------------------------------------------------------------

function checkWeekOf(weekOf: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekOf)) throw new BriefError(`weekOf must be a date, YYYY-MM-DD, got ${weekOf}.`);
  const date = new Date(`${weekOf}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== weekOf) throw new BriefError(`weekOf is not a real date: ${weekOf}.`);
  if (date.getUTCDay() !== 1) throw new BriefError(`weekOf must be a Monday (the brief runs every Monday), got ${weekOf}.`);
}

function checkFunnel(funnel: FunnelCounts, what: string): FunnelCounts {
  const checked = {} as FunnelCounts;
  for (const stage of FUNNEL_STAGES) {
    const value = funnel[stage];
    if (!Number.isSafeInteger(value) || value < 0) throw new BriefError(`${what}.${stage} must be a whole count >= 0, got ${String(value)}.`);
    checked[stage] = value;
  }
  return checked;
}

export const DEFAULT_COST_JUMP: Fraction = { numerator: 3n, denominator: 2n };
export const DEFAULT_MIN_JUDGED_FOR_AUTONOMY = 5;

type ResolvedThresholds = {
  contributionIFloorMicroUsd: bigint;
  costJump: Fraction;
  autonomyFloorBps: bigint | null;
  minJudgedForAutonomy: number;
};

function resolveThresholds(given: BriefThresholds = {}): ResolvedThresholds {
  const costJump = given.costJump ?? DEFAULT_COST_JUMP;
  if (costJump.numerator < 0n || costJump.denominator <= 0n) throw new BriefError("costJump must be a non-negative fraction with a positive denominator.");
  const minJudged = given.minJudgedForAutonomy ?? DEFAULT_MIN_JUDGED_FOR_AUTONOMY;
  if (!Number.isSafeInteger(minJudged) || minJudged < 1) throw new BriefError(`minJudgedForAutonomy must be a whole number >= 1, got ${minJudged}.`);
  const autonomyFloor = given.autonomyFloorBps ?? null;
  if (autonomyFloor !== null && autonomyFloor < 0n) throw new BriefError(`autonomyFloorBps cannot be negative, got ${autonomyFloor}.`);
  return {
    contributionIFloorMicroUsd: given.contributionIFloorMicroUsd ?? 0n,
    costJump,
    autonomyFloorBps: autonomyFloor,
    minJudgedForAutonomy: minJudged,
  };
}

// ---------------------------------------------------------------------------
// Building the brief
// ---------------------------------------------------------------------------

export function buildWeeklyBrief(input: WeeklyBriefInput): WeeklyBrief {
  checkWeekOf(input.weekOf);
  const rows = input.usage.map((row) => usageRowSchema.parse(row));
  const previousRows = input.previousUsage?.map((row) => usageRowSchema.parse(row));
  const funnel = checkFunnel(input.funnel, "funnel");
  const previousFunnel = input.previousFunnel === undefined ? null : checkFunnel(input.previousFunnel, "previousFunnel");
  const thresholds = resolveThresholds(input.thresholds);

  // The step 25 report owns the week's non-money numbers; this brief adds exact
  // money and the week-on-week view rather than recomputing them differently.
  const report = weeklyReport(rows, input.now);
  const previousReport = previousRows === undefined ? null : weeklyReport(previousRows, input.now);

  const costPerJob = costPerJobOf(rows, report.jobs);
  const previousCostPerJob = previousReport === null ? null : costPerJobOf(previousRows!, previousReport.jobs);
  const autonomy = autonomyBps(report.acceptedShare);
  const previousAutonomy = previousReport === null ? null : autonomyBps(previousReport.acceptedShare);
  // weeklyReport rounds the share; the count decides only whether a floor applies.
  const judged = rows.filter((row) => row.outcome === "accepted" || row.outcome === "corrected").length;

  const currentI = contributionNumber(input.contribution.contributionI);
  const currentII = contributionNumber(input.contribution.contributionII);
  const previousI = input.previousContribution === undefined ? null : contributionNumber(input.previousContribution.contributionI);
  const previousII = input.previousContribution === undefined ? null : contributionNumber(input.previousContribution.contributionII);
  const previousContribution = input.previousContribution;

  const metrics: BriefMetric[] = [
    metricOf({
      id: "companies-with-work",
      label: "Companies with work",
      unit: "count",
      betterWhen: "higher",
      value: BigInt(report.activeCompanies),
      previous: previousReport === null ? null : BigInt(previousReport.activeCompanies),
    }),
    metricOf({
      id: "jobs",
      label: "Jobs",
      unit: "count",
      betterWhen: "higher",
      value: BigInt(report.jobs),
      previous: previousReport === null ? null : BigInt(previousReport.jobs),
    }),
    metricOf({
      id: "verified-autonomy",
      label: "Verified autonomy",
      unit: "basis-points",
      betterWhen: "higher",
      value: autonomy,
      previous: previousAutonomy,
      ...(autonomy === null ? { note: "no judged work yet (accepted or corrected)" } : {}),
    }),
    metricOf({
      id: "cost-per-job",
      label: "Cost per job",
      unit: "micro-usd",
      betterWhen: "lower",
      value: costPerJob,
      previous: previousCostPerJob,
      ...(costPerJob === null ? { note: "no jobs this week" } : {}),
    }),
    metricOf({
      id: "contribution-i",
      label: "Contribution I",
      unit: "micro-usd",
      betterWhen: "higher",
      value: currentI.micro,
      previous: previousI?.micro ?? null,
      comparable: currentI.complete && (previousI === null || previousI.complete),
      displayText: formatContribution(input.contribution.contributionI, input.contribution.fx),
      previousText: previousContribution === undefined ? undefined : formatContribution(previousContribution.contributionI, previousContribution.fx),
      ...(currentI.complete ? {} : { note: "USD part only: another currency is shown, not converted" }),
    }),
    metricOf({
      id: "contribution-ii",
      label: "Contribution II",
      unit: "micro-usd",
      betterWhen: "higher",
      value: currentII.micro,
      previous: previousII?.micro ?? null,
      comparable: currentII.complete && (previousII === null || previousII.complete),
      displayText: formatContribution(input.contribution.contributionII, input.contribution.fx),
      previousText: previousContribution === undefined ? undefined : formatContribution(previousContribution.contributionII, previousContribution.fx),
      ...(currentII.complete ? {} : { note: "USD part only: another currency is shown, not converted" }),
    }),
    metricOf({
      id: "pilot-shops",
      label: "Pilot shops",
      unit: "count",
      betterWhen: "higher",
      value: BigInt(funnel.pilot),
      previous: previousFunnel === null ? null : BigInt(previousFunnel.pilot),
    }),
    metricOf({
      id: "paying-shops",
      label: "Paying shops",
      unit: "count",
      betterWhen: "higher",
      value: BigInt(funnel.paying),
      previous: previousFunnel === null ? null : BigInt(previousFunnel.paying),
    }),
  ];

  // -------------------------------------------------------------------------
  // The move that matters, and the new starts
  // -------------------------------------------------------------------------
  let movedMost: BriefMetric | null = null;
  let bestChange = 0n;
  for (const metric of metrics) {
    const change = metric.changeBps;
    if (change === null) continue;
    const magnitude = change < 0n ? -change : change;
    if (magnitude === 0n) continue; // a flat week has no "one that moved most"
    if (movedMost === null || magnitude > bestChange) {
      movedMost = metric;
      bestChange = magnitude;
    }
  }
  const startedFromZero = metrics.filter((metric) => metric.value !== null && metric.previous === 0n && metric.value !== 0n);

  // -------------------------------------------------------------------------
  // Anything over a threshold
  // -------------------------------------------------------------------------
  const exceptions: BriefException[] = [];

  if (currentI.complete && currentI.micro < thresholds.contributionIFloorMicroUsd) {
    exceptions.push({
      id: "contribution-below-floor",
      severity: "page",
      message: `Contribution I is ${formatMicroUsd(currentI.micro)}, below the floor of ${formatMicroUsd(thresholds.contributionIFloorMicroUsd)}.`,
      evidence: { contributionI: formatMicroUsd(currentI.micro), floor: formatMicroUsd(thresholds.contributionIFloorMicroUsd) },
    });
  }

  if (costPerJob !== null && previousCostPerJob !== null && previousCostPerJob > 0n) {
    const jump = thresholds.costJump;
    if (costPerJob * jump.denominator >= previousCostPerJob * jump.numerator) {
      const ratio = formatTenths(roundFraction({ numerator: costPerJob * 10n, denominator: previousCostPerJob }));
      exceptions.push({
        id: "cost-per-job-jump",
        severity: "warn",
        message: `Cost per job is ${ratio}x last week's: ${formatMicroUsd(costPerJob)} against ${formatMicroUsd(previousCostPerJob)}.`,
        evidence: { costPerJob: formatMicroUsd(costPerJob), previous: formatMicroUsd(previousCostPerJob), ratio: `${ratio}x` },
      });
    }
  }

  if (thresholds.autonomyFloorBps !== null && autonomy !== null && judged >= thresholds.minJudgedForAutonomy && autonomy < thresholds.autonomyFloorBps) {
    exceptions.push({
      id: "autonomy-below-floor",
      severity: "warn",
      message: `Verified autonomy is ${formatBps(autonomy)} over ${judged} judged calls, below the floor of ${formatBps(thresholds.autonomyFloorBps)}.`,
      evidence: { autonomy: formatBps(autonomy), judged: String(judged), floor: formatBps(thresholds.autonomyFloorBps) },
    });
  }

  exceptions.sort((left, right) => (left.severity === right.severity ? (left.id < right.id ? -1 : 1) : left.severity === "page" ? -1 : 1));

  return {
    weekOf: input.weekOf,
    asOf: input.now.toISOString(),
    usageRows: rows.length,
    hasPreviousWeek: input.previousUsage !== undefined,
    contribution: {
      month: input.contribution.month,
      revenue: input.contribution.revenue,
      contributionIComplete: currentI.complete,
      contributionIIComplete: currentII.complete,
    },
    metrics,
    movedMost,
    startedFromZero,
    exceptions,
    quiet: exceptions.length === 0,
  };
}

// ---------------------------------------------------------------------------
// The one-page text: aggregate only, never a name or an id
// ---------------------------------------------------------------------------

export function formatWeeklyBrief(brief: WeeklyBrief): string {
  const lines: string[] = [
    `Weekly brief - week of ${brief.weekOf} (Monday), as of ${brief.asOf}`,
    `Contribution: ${brief.contribution.month}, revenue ${brief.contribution.revenue.length === 0 ? "none recorded" : brief.contribution.revenue.map((amount) => formatMoney(amount)).join(" + ")}`,
    "",
    "The numbers (this week, then last week)",
  ];

  for (const metric of brief.metrics) {
    const parts: string[] = [metric.display ?? "no data"];
    if (metric.value === null) {
      parts.push(`(${metric.note ?? "not measured this week"})`);
    } else {
      if (metric.previousDisplay !== null) {
        parts.push(`(was ${metric.previousDisplay}${metric.changeBps === null ? "" : `, ${formatChange(metric.changeBps)}`})`);
      }
      if (metric.note !== undefined) parts.push(`- ${metric.note}`);
    }
    lines.push(`  ${metric.label.padEnd(22)} ${parts.join(" ")}`);
  }

  lines.push("");
  if (!brief.hasPreviousWeek) {
    lines.push("Moved most: no previous week to compare yet.");
  } else if (brief.movedMost === null) {
    lines.push("Moved most: nothing moved on a real baseline.");
  } else {
    const metric = brief.movedMost;
    const verdict = metric.improved === true ? " (better)" : metric.improved === false ? " (worse)" : "";
    lines.push(`Moved most: ${metric.label}, ${metric.display ?? "no data"}${metric.changeBps === null ? "" : ` (${formatChange(metric.changeBps)})`}${verdict}`);
  }
  if (brief.startedFromZero.length > 0) {
    lines.push(`New from zero: ${brief.startedFromZero.map((metric) => `${metric.label} ${metric.display ?? "no data"}`).join(", ")}`);
  }

  lines.push("", `Exceptions: ${brief.quiet ? "none - a quiet week" : String(brief.exceptions.length)}`);
  for (const exception of brief.exceptions) lines.push(`  [${exception.severity}] ${exception.id}: ${exception.message}`);

  lines.push(
    "",
    "No customer names or company ids: every figure is an aggregate. Companies with work is not activation (a close signed by the reviewer is).",
    "Not in this brief yet: activation, day 7 and day 30 retention and referral (other records); CAC, LTV and payback (PENDING in unit-economics.md).",
  );
  return lines.join("\n");
}
