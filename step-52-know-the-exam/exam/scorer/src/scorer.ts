// Step 52: a small scorer for the PCSF-F practice questions in step-01 to step-51 READMEs.
// It reads keys, never writes answers into a question file, and reports what it can't read instead of guessing.
import { z } from "zod";

export const Letter = z.enum(["A", "B", "C", "D"]);
export const Key = z.object({ step: z.number().int().min(1), n: z.number().int().min(1), key: z.array(Letter).min(1).max(2), domain: z.number().int().min(1).max(9), objective: z.string().regex(/^\d\.\d+$/) });
export type Key = z.infer<typeof Key>;
export type Question = { step: number; n: number; text: string };
export type Tally = { right: number; of: number };

/** The guide's domain proportions for a 35-question diagnostic (domains 1 to 8). */
export const DOMAIN_COUNTS: Record<number, number> = { 1: 2, 2: 4, 3: 2, 4: 17, 5: 3, 6: 2, 7: 4, 8: 1 };

function section(readme: string, start: RegExp, end: RegExp): string {
  const s = readme.search(start);
  if (s < 0) return "";
  const rest = readme.slice(s);
  const nl = rest.indexOf("\n") + 1; // search for the end after the heading's own line
  const e = rest.slice(nl).search(end);
  return e < 0 ? rest : rest.slice(0, nl + e);
}

/** Keys from the "### Answers" section: `**N. K.**` or `**N. B, D.**`, then `*Domain d, ... (x.y ...).*`. */
export function parseKeys(readme: string, step: number): Key[] {
  const answers = section(readme, /^### Answers/m, /^## /m);
  const out: Key[] = [];
  const re = /^\*\*(\d+)\. ([A-D](?:, [A-D])?)\.\*\*[\s\S]*?\*Domain (\d), [^(]*\((\d\.\d+) /gm;
  for (const m of answers.matchAll(re)) out.push(Key.parse({ step, n: Number(m[1]), key: m[2].split(", "), domain: Number(m[3]), objective: m[4] }));
  return out;
}

/** Each question's text and options, from "## Practice questions" up to "### Answers". */
export function parseQuestions(readme: string, step: number): Question[] {
  const qs = section(readme, /^## Practice questions/m, /^### Answers/m);
  const parts = qs.split(/^(?=\*\*\d+\.\*\* )/m).slice(1);
  return parts.map((p) => ({ step, n: Number(p.match(/^\*\*(\d+)\./)![1]), text: p.trim() }));
}

export type MyAnswer = { kind: "letters"; step: number; n: number; letters: string[] } | { kind: "wrong"; step: number; wrong: number[]; skipped: number[] };
const LettersLine = /^(\d+)\.(\d+):\s*([A-D])(?:\s*,\s*([A-D]))?\s*$/;
const WrongLine = /^(\d+) wrong:\s*(none|\d+(?:\s*,\s*\d+)*)\s*(?:\|\s*not answered:\s*(\d+(?:\s*,\s*\d+)*))?\s*$/;

/** One answer per line: `7.3: A`, `7.2: B, D`, or the wrong-numbers form `7 wrong: 2, 5` (`7 wrong: none`),
 *  optionally `| not answered: 13, 14` for questions added after she answered the step. */
export function parseMyAnswers(text: string): { answers: MyAnswer[]; errors: { line: number; text: string }[] } {
  const answers: MyAnswer[] = [], errors: { line: number; text: string }[] = [];
  text.split("\n").forEach((raw, i) => {
    const l = raw.trim();
    if (!l || l.startsWith("#") || l.startsWith(">")) return;
    let m = l.match(LettersLine);
    if (m) { answers.push({ kind: "letters", step: +m[1], n: +m[2], letters: [m[3], m[4]].filter(Boolean) as string[] }); return; }
    m = l.match(WrongLine);
    if (m) { answers.push({ kind: "wrong", step: +m[1], wrong: m[2] === "none" ? [] : m[2].split(",").map((x) => +x.trim()), skipped: m[3] ? m[3].split(",").map((x) => +x.trim()) : [] }); return; }
    errors.push({ line: i + 1, text: l });
  });
  return { answers, errors };
}

const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export function score(keys: Key[], answers: MyAnswer[], steps: number[]) {
  const res = { steps: {} as Record<number, Tally>, domains: {} as Record<number, Tally>, objectives: {} as Record<string, Tally>, missing: [] as number[] };
  const add = (k: Key, ok: boolean) => {
    for (const [bag, id] of [[res.steps, k.step], [res.domains, k.domain], [res.objectives, k.objective]] as const) {
      const t = ((bag as any)[id] ??= { right: 0, of: 0 }); t.of++; if (ok) t.right++;
    }
  };
  for (const step of steps) {
    const ks = keys.filter((k) => k.step === step);
    const wrong = answers.find((a) => a.kind === "wrong" && a.step === step) as Extract<MyAnswer, { kind: "wrong" }> | undefined;
    const letters = answers.filter((a) => a.kind === "letters" && a.step === step) as Extract<MyAnswer, { kind: "letters" }>[];
    if (!wrong && !letters.length) { res.missing.push(step); continue; }
    for (const k of ks) {
      if (wrong) { if (!wrong.skipped.includes(k.n)) add(k, !wrong.wrong.includes(k.n)); continue; }
      const a = letters.find((x) => x.n === k.n);
      add(k, !!a && same(a.letters, k.key));
    }
  }
  return res;
}

/** A small seeded random generator (mulberry32), so a seed always draws the same diagnostic. */
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function drawDiagnostic(keys: Key[], questions: Question[], seed: number) {
  const r = rng(seed);
  const picked: Key[] = [];
  for (const [d, count] of Object.entries(DOMAIN_COUNTS)) {
    const pool = keys.filter((k) => k.domain === Number(d) && questions.some((q) => q.step === k.step && q.n === k.n));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (pool.length < count) throw new Error(`domain ${d}: only ${pool.length} questions to draw ${count} from`);
    picked.push(...pool.slice(0, count));
  }
  for (let i = picked.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [picked[i], picked[j]] = [picked[j], picked[i]]; }
  const markdown = picked.map((k, i) => questions.find((q) => q.step === k.step && q.n === k.n)!.text.replace(/^\*\*\d+\.\*\*/, `**${i + 1}.**`)).join("\n\n");
  return { picked, markdown };
}
