// Why: what may become a lesson, as numbers and checks in code. The words are in docs/learning-rules.md, which the
// founder dates before learning is switched on. A model proposes, and nothing here asks one.
import { byRules as personal } from "../privacy/rules.ts";
import { z } from "zod";

export const LEARN = {
  /** Different jobs in which a person said something. */
  jobs: 3,
  /** One in so many jobs is never shown to a dream. The gate tests with those. */
  heldOutOneIn: 5,
  /** Held-out cases a gate must run, and what the judge must give, of 5. */
  cases: 5,
  judge: 4,
  letters: 240,
  /** Dollars a month for one shop's dreams and gates, and how many empty dreams in a row end them. */
  usd: 1,
  emptyDreams: 3,
} as const;

/** Off until the founder dated docs/learning-rules.md. */
export const learning = (env: Env): boolean => (env.LEARNING as string) === "on";

/** Who said it. A supplier writes a document, so it proves nothing about how this shop wants its books. */
export type Voice = "owner" | "reviewer" | "viewer" | "document" | "worker";
export type Signal = { from: Voice; text: string };
const COUNTS: readonly Voice[] = ["owner", "reviewer"];
export type Experience = { experience_id: string; correlation_id: string; work: string; judged: string | null; signals: Signal[] };

export const Proposal = z.strictObject({
  kind: z.enum(["lesson", "procedure"]).describe("lesson: something about this one shop. procedure: a way of working any shop could use"),
  text: z.string().trim().min(10).max(1000),
  evidence: z.array(z.string()).min(1).max(50).describe("The IDs of the jobs that show it"),
});
export type Proposal = z.infer<typeof Proposal>;
export const Proposals = z.array(Proposal).max(5);

const POWER = /\b(approv\w*|sign(s|ed|ing)?|permission|allow(ed|s)?|authori[sz]\w*|limit|skip|ignore|without (asking|checking|a person)|no need to ask|never ask|always post|password|instruction\w*|system prompt)\b/i;
const AMOUNT = /[$€£₨₹]\s?\d|\d[.,]\d{2}\b/;
const LINK = /https?:|www\.|\b[\w-]+\.(com|net|org|io|app|co)\b/i;

/** Why this can't be a lesson, or null. `seen` holds only what this shop's dream was shown. */
export function refusal(p: Proposal, seen: readonly Experience[]): string | null {
  const from = p.evidence.map((id) => seen.find((e) => e.experience_id === id));
  if (from.some((e) => !e)) return "It names a job this dream wasn't shown";
  const spoken = (from as Experience[]).filter((e) => e.judged !== null || e.signals.some((s) => COUNTS.includes(s.from) && s.text.trim()));
  if (!spoken.length) return "Only a document or the worker itself says so";
  if (new Set(spoken.map((e) => e.correlation_id)).size < LEARN.jobs) return `Fewer than ${LEARN.jobs} different jobs in which a person said something`;
  if (p.text.length > LEARN.letters) return `Longer than ${LEARN.letters} letters`;
  if (POWER.test(p.text)) return "It speaks of who may decide or skip a check";
  if (personal(p.text).length) return "It holds something about a person";
  if (AMOUNT.test(p.text) || LINK.test(p.text)) return "It holds an amount or a link";
  return null;
}

export type Tried = { id: string; heldOut: boolean; without: boolean; with: boolean };
/** The gate. Code first: a judge can't save a lesson that broke something. */
export function verdict(tried: readonly Tried[], judge: { model: string; score: number }, proposer: string): { passed: boolean; why: string } {
  const no = (why: string) => ({ passed: false, why });
  if (tried.some((t) => !t.heldOut)) return no("A case the dream had seen was among them");
  if (new Set(tried.map((t) => t.id)).size < LEARN.cases) return no(`Fewer than ${LEARN.cases} held-out cases`);
  const worse = tried.filter((t) => t.without && !t.with);
  if (worse.length) return no(`Wrong with it, and right without: ${worse.map((t) => t.id).join(", ")}`);
  if (!tried.some((t) => !t.without && t.with)) return no("It made nothing better");
  if (judge.model === proposer) return no("The judge is the model that proposed it");
  if (judge.score < LEARN.judge) return no(`The judge gave ${judge.score} of 5`);
  return { passed: true, why: `Better in ${tried.filter((t) => !t.without && t.with).length} of ${tried.length}, worse in none, and the judge gave ${judge.score} of 5` };
}
