// Why: one page a week: where people stand, by segment and step, and what a customer cost by channel beside step 41's.
import { type Costs, funnel, type Person, SEGMENTS, STEPS } from "./outreach.ts";

export type Channel = { name: string; experiments: string[]; spent: number | null };
/** `baseline` is the CAC of the channel proven in step 41. A new channel must beat it before it gets more. */
export type Channels = { baseline: number | null; channels: Channel[] };
export type Content = { id: string; segment: string; due: string; state: "draft" | "approved" | "stopped" };

/** Fewer people than this say nothing about a share, so we never compare channels on them. */
export const ENOUGH = 3;

export function readChannels(c: Channels, people: Person[]): Channels {
  const all = c.channels.flatMap((x) => x.experiments);
  if (new Set(all).size !== all.length) throw new Error("An experiment belongs to two channels");
  const lost = people.find((p) => !all.includes(p.experiment));
  if (lost) throw new Error(`Experiment ${lost.experiment} belongs to no channel, so its cost would be lost`);
  return c;
}

const cell = (n: number | null) => (n === null ? "unknown" : n.toFixed(2));
export function report(day: string, people: Person[], costs: Costs, given: Channels, content: Content[]): string {
  const { baseline, channels } = readChannels(given, people);
  const stages = SEGMENTS.map((s) => {
    const mine = people.filter((p) => p.segment === s);
    return `| ${s} | ${STEPS.map((step) => mine.filter((p) => p.reached === step && p.status === "open").length).join(" | ")} | ${mine.filter((p) => p.status !== "open").length} |`;
  });
  const cac = channels.map((c) => {
    const mine = people.filter((p) => c.experiments.includes(p.experiment));
    const f = funnel(mine, { ...costs, spent: c.spent });
    const verdict = f.won < ENOUGH ? `too few won to compare: ${f.won}` : f.cac === null || baseline === null ? "can't compare: a number is unknown" : f.cac < baseline ? "beats the baseline" : "doesn't beat the baseline. No more money or time";
    return `| ${c.name} | ${mine.length} | ${(f.minutes / 60).toFixed(1)} | ${cell(f.cost)} | ${f.won} | ${f.won ? cell(f.cac) : "none"} | ${verdict} |`;
  });
  return [
    `# Pipeline, ${day}`, "", people.length ? `${people.length} people on the list.` : "**Nobody is on the list yet, so every number is zero.**", "",
    "## Where people stand now, by segment", "", `| Segment | ${STEPS.join(" | ")} | said no or stop |`, `| --- |${" --- |".repeat(STEPS.length + 1)}`, ...stages, "",
    `## What a customer cost, by channel, in ${costs.currency}`, "", `Baseline from step 41: ${baseline === null ? "**none yet**" : baseline.toFixed(2)}`, "",
    "| Channel | People | Our hours | Cost | Won | CAC | Against the baseline |", "| --- | --- | --- | --- | --- | --- | --- |", ...cac, "",
    "## Content", "", content.length ? "| Piece | For | Due | State |\n| --- | --- | --- | --- |" : "None.", ...content.map((c) => `| ${c.id} | ${c.segment} | ${c.due}${c.due < day && c.state !== "approved" ? ", late" : ""} | ${c.state} |`),
  ].join("\n");
}
