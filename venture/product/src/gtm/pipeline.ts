// Step 48: the go-to-market pipeline, a pure function over deals the founder
// recorded. It answers three questions the weekly report asks: how many deals
// reached each stage, what one customer costs through each channel, and whether
// that cost beats the step 41 baseline.
//
// The rules that shape it:
// - It reads nothing and writes nothing: the caller passes the deals already
//   recorded in the founder's private tracker. No name, email, phone or company
//   id is part of a deal, and nothing here can look one up.
// - A segment outside the three defined in venture/docs/gtm/segments.md is
//   refused, not counted. A new segment is a founder decision, not a typo.
// - Every rate is null when its denominator is zero: an empty pipeline has no
//   conversion rate, and a channel with no customer won has no CAC. It is never
//   shown as zero.
// - Money is exact integer minor units (paisa, cents) as bigint, never a float.
//   Two currencies are never added or compared.
// - A deal counts at every stage it has reached, so a deal stuck at "call" is
//   still a first contact and a reply. That is what makes the conversion real.
//
// This file imports zod only, so it runs and is tested with no account and no
// deploy-time package.

import { z } from "zod";

/** An input the pipeline cannot accept; named so a caller can see what was wrong. */
export class PipelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PipelineError";
  }
}

// ---------------------------------------------------------------------------
// The defined vocabulary
// ---------------------------------------------------------------------------

/**
 * The three segments in venture/docs/gtm/segments.md. Only the first has
 * interview evidence today; the other two are hypotheses and are marked so in
 * that file. The pipeline counts all three, and refuses anything else.
 */
export const SEGMENTS = ["independent-retailer", "accounting-firm", "small-service-business"] as const;
export type Segment = (typeof SEGMENTS)[number];

/**
 * The stages of venture/docs/funnel.md, in order. "won" means a signed order
 * form and the first payment: a pilot is not a win, and a reply is not a deal.
 */
export const STAGES = ["first-contact", "reply", "call", "pilot", "won"] as const;
export type Stage = (typeof STAGES)[number];

/**
 * The channels weighed in venture/docs/channel.md, in its order: referrals from
 * accountants, a retailers' association, the AI app directory, an incumbent
 * marketplace, and outbound messages to owners.
 */
export const CHANNELS = ["referral", "association", "directory", "marketplace", "outbound"] as const;
export type Channel = (typeof CHANNELS)[number];

/**
 * Declared here rather than imported so this module depends on zod alone. The
 * values match venture/product/src/core/money.ts.
 */
export type Currency = "PKR" | "USD";
const CURRENCIES: readonly Currency[] = ["PKR", "USD"];

/** One deal in progress. No person, company or contact detail belongs here. */
export type Deal = {
  /** The tracker's own id, for example "T-014". It is never a person's name. */
  id: string;
  segment: Segment;
  stage: Stage;
  channel: Channel;
  /** ISO date or date-time, for example "2026-12-21". */
  createdAt: string;
  /** The date the order form was signed and the first payment landed; null before. */
  wonAt: string | null;
};

/** What one channel cost in a period: money spent, plus the founder's time at a stated rate. */
export type ChannelSpend = {
  channel: Channel;
  /** Tools, listings, ads, travel: integer minor units. */
  moneyMinor: bigint;
  /** The founder's own time on this channel in the period. */
  minutes: number;
  /** The rate the founder states for an hour of their time, in minor units. */
  hourlyRateMinor: bigint;
  currency: Currency;
};

export type CacAmount = { amountMinor: bigint; currency: Currency };

export type StageCounts = Record<Stage, number>;

export type Conversion = {
  from: Stage;
  to: Stage;
  /** Deals that reached the later stage. */
  numerator: number;
  /** Deals that reached the earlier stage. */
  denominator: number;
  /** numerator / denominator, four decimal places; null when no deal reached the earlier stage. */
  rate: number | null;
};

export type Funnel = {
  counts: StageCounts;
  conversions: Conversion[];
  /** Deals won out of first contacts, four decimal places; null with no first contact. */
  firstContactToWon: number | null;
};

export type CacRow = {
  channel: Channel;
  currency: Currency | null;
  /** null when no spend was recorded for this channel: unknown, not zero. */
  spendMinor: bigint | null;
  /** The founder's time at their stated rate, in minor units; null with no spend record. */
  timeMinor: bigint | null;
  /** spendMinor + timeMinor; null with no spend record. */
  totalMinor: bigint | null;
  /** Deals in this channel at the "won" stage (a segment filter, when given, is applied). */
  won: number;
  /** totalMinor / won, rounded to the nearest minor unit; null when won is 0 or spend is unknown. */
  cacMinor: bigint | null;
  /** Why cacMinor is null, in plain words; null when a CAC exists. */
  reason: string | null;
};

export type BaselineVerdict =
  | "beats-baseline"
  | "at-baseline"
  | "worse-than-baseline"
  | "no-cac"
  | "no-baseline";

export type BaselineComparison = {
  cacMinor: bigint | null;
  baselineMinor: bigint | null;
  currency: Currency | null;
  /** cac - baseline; negative is better. null when either side is missing. */
  differenceMinor: bigint | null;
  /** cac / baseline in basis points of the baseline; null with no baseline or a zero baseline. */
  ratioBps: number | null;
  verdict: BaselineVerdict;
  reason: string;
};

export type ChannelReport = CacRow & {
  /** null when the caller passed no baseline (the state today: step 41's funnel.md is unfilled). */
  baseline: BaselineComparison | null;
};

export type PipelineReport = {
  asOf: string;
  totalDeals: number;
  segments: Array<{ segment: Segment; funnel: Funnel }>;
  channels: ChannelReport[];
  /** Plain sentences about what the numbers cannot say. Never a number invented to fill a gap. */
  warnings: string[];
};

// ---------------------------------------------------------------------------
// Small exact helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** Integer division rounded half up, for an average such as CAC. */
function divideRoundHalfUp(total: bigint, by: bigint): bigint {
  if (by <= 0n) throw new PipelineError("Cannot divide by zero or a negative count.");
  const half = by / 2n;
  return total >= 0n ? (total + half) / by : -((-total + half) / by);
}

/** Integer division rounded half up, as a number, for a ratio in basis points. */
function ratioBpsOf(part: bigint, whole: bigint): number {
  return Number(divideRoundHalfUp(part * 10_000n, whole));
}

export function formatMinor(amountMinor: bigint, currency: Currency): string {
  const negative = amountMinor < 0n;
  const abs = negative ? -amountMinor : amountMinor;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${currency} ${negative ? "-" : ""}${abs / 100n}.${fraction}`;
}

function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(text)) return false;
  return !Number.isNaN(Date.parse(text));
}

function includes<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

function checkCurrency(value: string): Currency {
  if (!includes(CURRENCIES, value)) {
    throw new PipelineError(`Currency must be one of ${CURRENCIES.join(", ")}; got "${value}".`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Deals
// ---------------------------------------------------------------------------

const dealInputSchema = z
  .object({
    id: z.string().min(1),
    segment: z.string().min(1),
    stage: z.string().min(1),
    channel: z.string().min(1),
    createdAt: z.string().min(1),
    wonAt: z.string().min(1).nullish(),
  })
  .strict();

/**
 * Adds one deal to the list and returns a new list. The list is never changed in
 * place. Refuses, with a plain message:
 * - a segment that is not one of the three defined in segments.md;
 * - a stage or channel outside the defined lists;
 * - a duplicate id;
 * - a date that is not a real date;
 * - a won deal with no wonAt, or an unwon deal with one;
 * - a wonAt earlier than createdAt.
 */
export function addDeal(deals: readonly Deal[], candidate: unknown): Deal[] {
  const parsed = dealInputSchema.safeParse(candidate);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".") || "deal";
    throw new PipelineError(`A deal needs ${where} as text; got ${JSON.stringify(candidate)}.`);
  }
  const input = parsed.data;

  if (!includes(SEGMENTS, input.segment)) {
    throw new PipelineError(
      `Unknown segment "${input.segment}". The defined segments are ${SEGMENTS.join(", ")}. ` +
        "A new segment is a founder decision written in venture/docs/gtm/segments.md first.",
    );
  }
  const segment: Segment = input.segment;

  if (!includes(STAGES, input.stage)) {
    throw new PipelineError(`Unknown stage "${input.stage}". The stages are ${STAGES.join(", ")}.`);
  }
  const stage: Stage = input.stage;

  if (!includes(CHANNELS, input.channel)) {
    throw new PipelineError(`Unknown channel "${input.channel}". The channels are ${CHANNELS.join(", ")}.`);
  }
  const channel: Channel = input.channel;

  if (deals.some((deal) => deal.id === input.id)) {
    throw new PipelineError(`A deal with id "${input.id}" is already in the pipeline.`);
  }

  if (!isDate(input.createdAt)) {
    throw new PipelineError(`createdAt is not a real date: "${input.createdAt}". Use YYYY-MM-DD.`);
  }
  const wonAt = input.wonAt ?? null;
  if (wonAt !== null && !isDate(wonAt)) {
    throw new PipelineError(`wonAt is not a real date: "${wonAt}". Use YYYY-MM-DD, or null.`);
  }

  if (stage === "won" && wonAt === null) {
    throw new PipelineError(
      `Deal "${input.id}" is at "won" with no wonAt. A win is a signed order form and the first payment, so it needs its date.`,
    );
  }
  if (stage !== "won" && wonAt !== null) {
    throw new PipelineError(
      `Deal "${input.id}" has a wonAt but its stage is "${stage}". Set the stage to "won", or leave wonAt null.`,
    );
  }
  if (wonAt !== null && Date.parse(wonAt) < Date.parse(input.createdAt)) {
    throw new PipelineError(
      `Deal "${input.id}" was won (${wonAt}) before it was created (${input.createdAt}).`,
    );
  }

  return [...deals, { id: input.id, segment, stage, channel, createdAt: input.createdAt, wonAt }];
}

// ---------------------------------------------------------------------------
// The funnel
// ---------------------------------------------------------------------------

/**
 * Counts deals by stage, optionally for one segment. A deal counts at every
 * stage it has reached: a deal at "call" is also a reply and a first contact, so
 * each conversion is real deals that moved on divided by deals that could have.
 */
export function funnel(deals: readonly Deal[], segment?: Segment): Funnel {
  const selected = segment === undefined ? deals : deals.filter((deal) => deal.segment === segment);
  const counts: StageCounts = { "first-contact": 0, reply: 0, call: 0, pilot: 0, won: 0 };

  for (const deal of selected) {
    const reached = STAGES.indexOf(deal.stage);
    if (reached < 0) throw new PipelineError(`Deal "${deal.id}" has an unknown stage "${deal.stage}".`);
    for (let index = 0; index <= reached; index += 1) counts[STAGES[index]!] += 1;
  }

  const conversions: Conversion[] = [];
  for (let index = 1; index < STAGES.length; index += 1) {
    const from = STAGES[index - 1]!;
    const to = STAGES[index]!;
    const denominator = counts[from];
    const numerator = counts[to];
    conversions.push({
      from,
      to,
      numerator,
      denominator,
      rate: denominator === 0 ? null : round(numerator / denominator, 4),
    });
  }

  const firstContacts = counts["first-contact"];
  return {
    counts,
    conversions,
    firstContactToWon: firstContacts === 0 ? null : round(counts.won / firstContacts, 4),
  };
}

// ---------------------------------------------------------------------------
// CAC by channel
// ---------------------------------------------------------------------------

/**
 * The cost of winning one customer through each channel that has a deal or a
 * spend record, in venture/docs/channel.md's order. CAC = (money spent + the
 * founder's time at their stated rate) / customers won.
 *
 * Channel spend is recorded for the channel, not per segment, so this is never
 * filtered by segment: dividing a whole channel's spend by one segment's wins
 * would overstate that segment's CAC.
 *
 * A channel with no spend record has no CAC (unknown, not zero), and so does a
 * channel with no customer won. Refuses two spend records for one channel.
 */
export function cacByChannel(deals: readonly Deal[], spends: readonly ChannelSpend[] = []): CacRow[] {
  const byChannel = new Map<Channel, ChannelSpend>();
  for (const spend of spends) {
    if (!includes(CHANNELS, spend.channel)) {
      throw new PipelineError(`Unknown channel "${String(spend.channel)}" in a spend record.`);
    }
    if (byChannel.has(spend.channel)) {
      throw new PipelineError(
        `Two spend records for "${spend.channel}". One channel has one row per period; add them first.`,
      );
    }
    if (spend.moneyMinor < 0n) throw new PipelineError(`Money spent on "${spend.channel}" cannot be negative.`);
    if (spend.hourlyRateMinor < 0n) throw new PipelineError(`The hourly rate for "${spend.channel}" cannot be negative.`);
    if (!Number.isSafeInteger(spend.minutes) || spend.minutes < 0) {
      throw new PipelineError(`Minutes on "${spend.channel}" must be a whole number >= 0, got ${spend.minutes}.`);
    }
    checkCurrency(spend.currency);
    byChannel.set(spend.channel, spend);
  }

  const used = new Set<Channel>();
  for (const spend of byChannel.values()) used.add(spend.channel);
  for (const deal of deals) used.add(deal.channel);

  const rows: CacRow[] = [];
  for (const channel of CHANNELS) {
    if (!used.has(channel)) continue;
    const spend = byChannel.get(channel);
    const won = deals.filter((deal) => deal.channel === channel && deal.stage === "won").length;

    if (spend === undefined) {
      rows.push({
        channel,
        currency: null,
        spendMinor: null,
        timeMinor: null,
        totalMinor: null,
        won,
        cacMinor: null,
        reason: "no spend was recorded for this channel, so its CAC is unknown, not zero",
      });
      continue;
    }

    const timeMinor = (BigInt(spend.minutes) * spend.hourlyRateMinor + 59n) / 60n;
    const totalMinor = spend.moneyMinor + timeMinor;

    if (won === 0) {
      rows.push({
        channel,
        currency: spend.currency,
        spendMinor: spend.moneyMinor,
        timeMinor,
        totalMinor,
        won,
        cacMinor: null,
        reason: "no customer has been won through this channel yet, so it has no CAC",
      });
      continue;
    }

    rows.push({
      channel,
      currency: spend.currency,
      spendMinor: spend.moneyMinor,
      timeMinor,
      totalMinor,
      won,
      cacMinor: divideRoundHalfUp(totalMinor, BigInt(won)),
      reason: null,
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// The step 41 baseline
// ---------------------------------------------------------------------------

/**
 * Compares one CAC with the baseline CAC from step 41, passed in by the caller.
 * Never divides by a zero baseline: the ratio is null and the verdict still
 * says whether the CAC is higher, equal or lower. Refuses two currencies.
 */
export function compareCacToBaseline(
  cac: CacAmount | null | undefined,
  baseline: CacAmount | null | undefined,
): BaselineComparison {
  const actual = cac ?? null;
  const base = baseline ?? null;

  if (actual !== null) {
    if (actual.amountMinor < 0n) throw new PipelineError("A CAC cannot be negative.");
    checkCurrency(actual.currency);
  }
  if (base !== null) {
    if (base.amountMinor < 0n) throw new PipelineError("A baseline CAC cannot be negative.");
    checkCurrency(base.currency);
  }

  if (actual !== null && base !== null && actual.currency !== base.currency) {
    throw new PipelineError(
      `Cannot compare ${actual.currency} with ${base.currency}: convert both to one currency first, and say which rate was used.`,
    );
  }

  if (actual === null) {
    return {
      cacMinor: null,
      baselineMinor: base?.amountMinor ?? null,
      currency: base?.currency ?? null,
      differenceMinor: null,
      ratioBps: null,
      verdict: "no-cac",
      reason: "No customer has been won through this channel yet, so there is no CAC to compare.",
    };
  }

  if (base === null) {
    return {
      cacMinor: actual.amountMinor,
      baselineMinor: null,
      currency: actual.currency,
      differenceMinor: null,
      ratioBps: null,
      verdict: "no-baseline",
      reason:
        "No baseline CAC was given (step 41), so nothing is compared. The number stands alone until the baseline exists.",
    };
  }

  const differenceMinor = actual.amountMinor - base.amountMinor;
  const ratioBps = base.amountMinor === 0n ? null : ratioBpsOf(actual.amountMinor, base.amountMinor);
  const actualText = formatMinor(actual.amountMinor, actual.currency);
  const baseText = formatMinor(base.amountMinor, base.currency);

  if (differenceMinor === 0n) {
    return {
      cacMinor: actual.amountMinor,
      baselineMinor: base.amountMinor,
      currency: actual.currency,
      differenceMinor,
      ratioBps,
      verdict: "at-baseline",
      reason: `CAC is ${actualText}, the same as the step 41 baseline.`,
    };
  }

  if (differenceMinor < 0n) {
    return {
      cacMinor: actual.amountMinor,
      baselineMinor: base.amountMinor,
      currency: actual.currency,
      differenceMinor,
      ratioBps,
      verdict: "beats-baseline",
      reason: `CAC is ${actualText}, ${formatMinor(-differenceMinor, actual.currency)} below the step 41 baseline of ${baseText}.`,
    };
  }

  return {
    cacMinor: actual.amountMinor,
    baselineMinor: base.amountMinor,
    currency: actual.currency,
    differenceMinor,
    ratioBps,
    verdict: "worse-than-baseline",
    reason: `CAC is ${actualText}, ${formatMinor(differenceMinor, actual.currency)} above the step 41 baseline of ${baseText}. It gets no more money or time until it beats the baseline.`,
  };
}

// ---------------------------------------------------------------------------
// The weekly report
// ---------------------------------------------------------------------------

export type PipelineReportInput = {
  /** The day the report is run, YYYY-MM-DD. */
  asOf: string;
  deals: readonly Deal[];
  spends?: readonly ChannelSpend[];
  /** Step 41's CAC, or null when it recorded none. */
  baseline?: CacAmount | null;
  /** Optional: report one segment only. */
  segment?: Segment;
};

/**
 * Builds the weekly report: the funnel for each segment, CAC by channel, and
 * each channel's comparison with the baseline. It adds warnings for what the
 * numbers cannot say, so a quiet week reads as quiet and never as success.
 */
export function buildPipelineReport(input: PipelineReportInput): PipelineReport {
  if (!isDate(input.asOf)) throw new PipelineError(`asOf is not a real date: "${input.asOf}". Use YYYY-MM-DD.`);
  if (input.segment !== undefined && !includes(SEGMENTS, input.segment)) {
    throw new PipelineError(`Unknown segment "${String(input.segment)}".`);
  }

  const selected = input.segment === undefined ? input.deals : input.deals.filter((deal) => deal.segment === input.segment);
  const baseline = input.baseline ?? null;
  const channels: ChannelReport[] = cacByChannel(selected, input.spends ?? []).map((row) => ({
    ...row,
    baseline: baseline === null ? null : compareCacToBaseline(row.cacMinor === null ? null : { amountMinor: row.cacMinor, currency: row.currency! }, baseline),
  }));

  const segments = SEGMENTS.filter((segment) => input.segment === undefined || segment === input.segment).map((segment) => ({
    segment,
    funnel: funnel(selected, segment),
  }));

  const warnings: string[] = [];
  if (selected.length === 0) {
    warnings.push("The pipeline is empty: no deal has been recorded yet, so every rate is blank, not zero.");
  }
  for (const row of channels) {
    if (row.totalMinor !== null && row.won === 0) {
      warnings.push(`${row.channel}: money and time are recorded and no customer has been won, so it has no CAC yet.`);
    }
    if (row.totalMinor === null && row.won > 0) {
      warnings.push(`${row.channel}: customers were won and no spend is recorded, so its CAC is unknown, not zero.`);
    }
  }
  if (baseline === null) {
    warnings.push("No baseline CAC was given, so no channel is compared with step 41.");
  }

  return { asOf: input.asOf, totalDeals: selected.length, segments, channels, warnings };
}

function rateText(rate: number | null): string {
  return rate === null ? "no data" : `${(rate * 100).toFixed(1)}%`;
}

/**
 * The report as plain text, for a Cron Trigger's message or a pasted note. It
 * holds no deal id, no company and no person: labels, counts, rates and amounts.
 */
export function formatPipelineReport(report: PipelineReport): string {
  const lines: string[] = [];
  lines.push(`Pipeline report, ${report.asOf}.`);
  lines.push(`Deals recorded: ${report.totalDeals}. A deal counts at every stage it has reached.`);

  for (const entry of report.segments) {
    lines.push("");
    lines.push(`${entry.segment}: ${entry.funnel.counts["first-contact"]} deal(s)`);
    if (entry.funnel.counts["first-contact"] === 0) {
      lines.push("  no deal has reached first contact, so there is no rate to show");
      continue;
    }
    for (const conversion of entry.funnel.conversions) {
      lines.push(
        `  ${conversion.from} -> ${conversion.to}: ${conversion.numerator} of ${conversion.denominator} (${rateText(conversion.rate)})`,
      );
    }
    lines.push(`  first contact -> won: ${rateText(entry.funnel.firstContactToWon)}`);
  }

  lines.push("");
  lines.push("CAC by channel");
  if (report.channels.length === 0) {
    lines.push("  no channel has a deal or a spend record");
  }
  for (const row of report.channels) {
    if (row.totalMinor === null) {
      lines.push(`  ${row.channel}: ${row.reason}`);
    } else {
      const total = formatMinor(row.totalMinor, row.currency!);
      const won = `${row.won} customer(s) won`;
      if (row.cacMinor === null) {
        lines.push(`  ${row.channel}: ${total} spent, ${won}; ${row.reason}`);
      } else {
        lines.push(`  ${row.channel}: ${total} spent, ${won} = ${formatMinor(row.cacMinor, row.currency!)} per customer`);
      }
    }
    if (row.baseline !== null) lines.push(`    ${row.baseline.reason}`);
  }

  if (report.warnings.length > 0) {
    lines.push("");
    lines.push("What the numbers cannot say");
    for (const warning of report.warnings) lines.push(`  - ${warning}`);
  }

  return `${lines.join("\n")}\n`;
}
