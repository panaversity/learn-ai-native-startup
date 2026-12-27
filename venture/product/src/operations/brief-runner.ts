// Step 42: the Monday brief runner.
//
// The Cron Trigger's scheduled handler calls this once a week. It reads every
// company's usage under that company's own row-level security (one call per
// company, never a shared read across tenants), combines the rows, builds one
// brief for the founders and sends its text by email.
//
// Two rules the runner keeps:
// - One brief for the whole business: the text never names a company, and the
//   aggregation is why it can leave a company id out without losing a number.
// - No partial brief: if one company's read fails, nothing is sent (a brief
//   built from half the rows would understate the week), and the error says
//   which company failed. The retry is the next Cron run or a manual re-run.

import type { UsageRow } from "../usage/usage.js";
import {
  buildWeeklyBrief,
  formatWeeklyBrief,
  type BriefThresholds,
  type ContributionSnapshot,
  type FunnelCounts,
  type WeeklyBriefInput,
} from "./weekly-brief.js";

/** Where the brief goes: the deploy shell supplies an email sender. */
export type BriefSender = {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
};

export type BriefRunnerDeps = {
  /** The Monday of the week covered, YYYY-MM-DD. */
  weekOf: string;
  now: () => Date;
  /** Every company id, from the directory the deployment owns. */
  companies: () => Promise<string[]>;
  /** One company's usage rows between two dates (inclusive), read as that company. */
  usageFor: (companyId: string, from: string, to: string) => Promise<UsageRow[]>;
  contribution: () => Promise<ContributionSnapshot>;
  previousContribution?: () => Promise<ContributionSnapshot | undefined>;
  funnel: () => Promise<FunnelCounts>;
  previousFunnel?: () => Promise<FunnelCounts | undefined>;
  thresholds?: BriefThresholds;
  sender: BriefSender;
  /** The founders' address, a deployment secret, never in a file. */
  to: string;
};

export type BriefRunResult = { sent: boolean; companies: number; text?: string };

/** The date `days` after `date` (UTC), YYYY-MM-DD. */
export function shiftDate(date: string, days: number): string {
  const start = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== date) throw new Error(`Not a date: ${date}`);
  start.setUTCDate(start.getUTCDate() + days);
  return start.toISOString().slice(0, 10);
}

/** The week covered by a Monday brief and the week before it, both inclusive. */
export function briefWindows(weekOf: string): { week: { from: string; to: string }; previous: { from: string; to: string } } {
  return {
    week: { from: weekOf, to: shiftDate(weekOf, 6) },
    previous: { from: shiftDate(weekOf, -7), to: shiftDate(weekOf, -1) },
  };
}

export async function runWeeklyBrief(deps: BriefRunnerDeps): Promise<BriefRunResult> {
  const companies = await deps.companies();
  if (companies.length === 0) {
    // A brief with no companies read would look like a quiet week, which it is not: it is a broken directory.
    throw new Error("No companies to read: refusing to send a brief that would look like a quiet week.");
  }
  const windows = briefWindows(deps.weekOf);

  const usage: UsageRow[] = [];
  const previousUsage: UsageRow[] = [];
  for (const companyId of companies) {
    let rows: UsageRow[];
    let previousRows: UsageRow[];
    try {
      rows = await deps.usageFor(companyId, windows.week.from, windows.week.to);
      previousRows = await deps.usageFor(companyId, windows.previous.from, windows.previous.to);
    } catch (error) {
      throw new Error(`Reading usage for company ${companyId} failed; no brief was sent. ${error instanceof Error ? error.message : String(error)}`);
    }
    usage.push(...rows);
    previousUsage.push(...previousRows);
  }

  const input: WeeklyBriefInput = {
    weekOf: deps.weekOf,
    now: deps.now(),
    usage,
    previousUsage,
    contribution: await deps.contribution(),
    funnel: await deps.funnel(),
    ...(deps.thresholds === undefined ? {} : { thresholds: deps.thresholds }),
  };
  if (deps.previousContribution) {
    const previous = await deps.previousContribution();
    if (previous !== undefined) input.previousContribution = previous;
  }
  if (deps.previousFunnel) {
    const previous = await deps.previousFunnel();
    if (previous !== undefined) input.previousFunnel = previous;
  }

  const text = formatWeeklyBrief(buildWeeklyBrief(input));
  await deps.sender.send({ to: deps.to, subject: `Weekly brief - week of ${deps.weekOf}`, text });
  return { sent: true, companies: companies.length, text };
}
