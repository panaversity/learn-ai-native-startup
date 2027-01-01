// Why: who is due a message, what it would say, and how far people came. It sends nothing: a person reads each batch,
// approves it and sends it. The tracker holds an ID and never a name, an address or a number.
export const STEPS = ["listed", "written", "replied", "talked", "trying", "paying"] as const;
export type Step = (typeof STEPS)[number];
const STATUS = ["open", "no", "stop"] as const; // stop: they asked us not to write again
const COLUMNS = ["id", "segment", "experiment", "messages", "first_on", "last_on", "reached", "status", "minutes"];
export type Person = { id: string; segment: string; experiment: string; messages: number; first_on: string; last_on: string; reached: Step; status: (typeof STATUS)[number]; minutes: number };
export type Costs = { currency: string; spent: number | null; hourly: number | null };

/** One first message, and at most two more. Days since the last one. */
export const MOST = 3;
const WAIT = [0, 4, 10];
export const PER_BATCH = 10; // more than one person can read with care

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isOneOf = <T extends string>(all: readonly T[], s: string): s is T => (all as readonly string[]).includes(s);

/** Refuses the whole file for one wrong line, so that a person's details aren't committed by a slip. */
export function readTracker(csv: string): Person[] {
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  if (head !== COLUMNS.join(",")) throw new Error(`The columns must be: ${COLUMNS.join(",")}`);
  const people = lines.filter(Boolean).map((line, i) => {
    const wrong = (what: string) => new Error(`Line ${i + 2}: ${what}`); // without the line itself: it may hold a name
    const f = line.split(",");
    if (f.length !== COLUMNS.length) throw wrong("it has too many or too few fields");
    const [id, segment, experiment, messages, first_on, last_on, reached, status, minutes] = f as [string, string, string, string, string, string, string, string, string];
    if (!/^P\d{3}$/.test(id)) throw wrong("the ID must be like P001");
    if (!isOneOf(SEGMENTS, segment)) throw wrong(`the segment must be one of ${SEGMENTS.join(", ")}`);
    if (!/^E\d{2}$/.test(experiment)) throw wrong("the experiment must be like E01");
    if (!/^[0-3]$/.test(messages) || !/^\d{1,5}$/.test(minutes)) throw wrong("messages must be 0 to 3, and minutes a whole number");
    const n = Number(messages);
    if (n === 0 ? first_on || last_on : !isDay(first_on) || !isDay(last_on) || first_on > last_on) throw wrong("the days don't fit the messages");
    if (!isOneOf(STEPS, reached) || !isOneOf(STATUS, status)) throw wrong("the step or the status isn't one we use");
    if ((n === 0) !== (reached === "listed")) throw wrong("somebody who was written to is at least 'written', and nobody else is");
    return { id, segment, experiment, messages: n, first_on, last_on, reached, status, minutes: Number(minutes) };
  });
  if (new Set(people.map((p) => p.id)).size !== people.length) throw new Error("An ID is there twice");
  return people;
}
export const SEGMENTS = ["accountant", "retailer"] as const;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** Whoever answered, said no or asked us to stop gets nothing more from here. */
export const due = (people: Person[], today: string): Person[] =>
  people.filter((p) => p.status === "open" && (p.reached === "listed" || p.reached === "written") && p.messages < MOST && (p.messages === 0 || daysBetween(p.last_on, today) >= WAIT[p.messages]!))
    .sort((a, b) => b.messages - a.messages || a.id.localeCompare(b.id)).slice(0, PER_BATCH);

/** `templates` is outreach/templates.md: a heading "## accountant 1" for each segment and message. */
export function textFor(templates: string, p: Person): string {
  const want = `## ${p.segment} ${p.messages + 1}\n`;
  const at = templates.indexOf(want);
  if (at < 0) throw new Error(`No template "${want.trim()}"`);
  return templates.slice(at + want.length).split(/^## /m)[0]!.trim();
}

export type Batch = { day: string; ids: string[]; sha256: string };
/** What a person approves: these people, and these words. */
export const batchText = (day: string, people: Person[], templates: string) => [`Batch of ${day}`, ...people.map((p) => `${p.id}, ${p.segment}, message ${p.messages + 1}\n\n${textFor(templates, p)}`)].join("\n\n---\n\n");

export type Funnel = { steps: { step: Step; people: number; ofTheOnesBefore: string }[]; minutes: number; won: number; cost: number | null; cac: number | null };
export function funnel(people: Person[], costs: Costs): Funnel {
  const counts = STEPS.map((_, i) => people.filter((p) => STEPS.indexOf(p.reached) >= i).length);
  const minutes = people.reduce((n, p) => n + p.minutes, 0);
  const won = counts.at(-1)!;
  // What is unknown stays unknown: an hour without a price isn't free.
  const cost = costs.spent === null || costs.hourly === null ? null : Math.round((costs.spent + (minutes / 60) * costs.hourly) * 100) / 100;
  return {
    steps: STEPS.map((step, i) => ({ step, people: counts[i]!, ofTheOnesBefore: i === 0 ? "" : `${counts[i]} of ${counts[i - 1]}` })),
    minutes, won, cost, cac: cost === null || won === 0 ? null : Math.round((cost / won) * 100) / 100,
  };
}
export function inWords(f: Funnel, currency: string): string {
  const cac = f.cac !== null ? `${f.cac.toFixed(2)} ${currency}: ${f.cost!.toFixed(2)} divided by ${f.won}`
    : f.cost === null ? "unknown. Set `spent` and `hourly` in outreach/costs.json: your own hours count" : `none yet. ${f.cost.toFixed(2)} ${currency} spent, and nobody pays`;
  return ["| Step | People | Of those before |", "| --- | --- | --- |", ...f.steps.map((s) => `| ${s.step} | ${s.people} | ${s.ofTheOnesBefore} |`), "", `**Our own time:** ${(f.minutes / 60).toFixed(1)} hours`, `**CAC:** ${cac}`].join("\n");
}
