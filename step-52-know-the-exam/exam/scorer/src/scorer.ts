// Why: turns the answer keys in the step READMEs and my own answers into scores by step, domain and objective.
import { z } from "zod";

const Letter = z.enum(["A", "B", "C", "D"]);
const Letters = z.array(Letter).min(1).max(2).refine((l) => new Set(l).size === l.length, "the same letter twice");
const Question = z
  .strictObject({ step: z.number().int().min(1).max(51), number: z.number().int().min(1).max(40), two: z.boolean(), text: z.string().min(1), key: Letters, domain: z.number().int().min(1).max(8), objective: z.string().regex(/^[1-8]\.\d{1,2}$/) })
  .refine((q) => q.key.length === (q.two ? 2 : 1), "the key has the wrong number of letters")
  .refine((q) => q.objective.startsWith(`${q.domain}.`), "the objective belongs to another domain");
export type Question = z.infer<typeof Question>;
type Letters = z.infer<typeof Letters>;
export type Tally = { right: number; of: number };

/** Questions of a 35-question diagnostic for domains 1 to 8, from step 52's README. */
export const DRAW = [2, 4, 2, 17, 3, 2, 4, 1];

export function readStep(step: number, readme: string): Question[] {
  const [, rest = ""] = readme.split(/^## Practice questions$/m);
  const [asked = "", answered = ""] = rest.split(/^### Answers$/m);
  const keys = new Map([...answered.matchAll(/^\*\*(\d+)\. ([A-D](?:, [A-D])*)\.\*\*.*?\*Domain (\d), [^*]*?\((\d\.\d{1,2}) [^*]*\*/gm)].map(([, n, key, domain, objective]) => [Number(n), { key: key!.split(", "), domain: Number(domain), objective }]));
  // A question on a shared case can't be read without it, so each one carries its case. What stands before the first heading is a note.
  const parts = asked.split(/^#### .*$/m).flatMap((block, i) => {
    const [before = "", ...questions] = block.split(/^(?=\*\*\d+\.\*\* )/m);
    return questions.map((q) => ({ part: q, shared: i && before.trim() ? `${before.trim()}\n\n` : "" }));
  });
  if (!parts.length || parts.length !== keys.size) throw new Error(`step ${step}: ${parts.length} questions and ${keys.size} keys that can be read`);
  return parts.map(({ part, shared }) => {
    const number = Number(/^\*\*(\d+)/.exec(part)![1]);
    const text = shared + part.replace(/^\*\*\d+\.\*\* /, "").trim();
    const out = Question.safeParse({ step, number, two: part.includes("*Choose two.*"), text, ...keys.get(number) });
    if (!out.success) throw new Error(`step ${step}, question ${number}: ${out.error.issues.map((i) => i.message).join("; ")}`);
    return out.data;
  });
}
export const readBook = (steps: [number, string][]) => steps.flatMap(([step, readme]) => readStep(step, readme));

/** One answer on a line, "7.3: A" or "7.2: B, D". Headings, quotes and empty lines are notes. Anything else is reported. */
function readLines(text: string, known: Set<string>) {
  const answers = new Map<string, Letters>();
  const problems: string[] = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(">")) return;
    const [, id, letters] = /^([\d.]+): *([A-Da-d](?: *, *[A-Da-d])?)$/.exec(line) ?? [];
    const read = Letters.safeParse(letters?.toUpperCase().split(/ *, */));
    const wrong = !id || !read.success ? "can't be read" : !known.has(id) ? "is no question" : answers.has(id) ? "answers a question twice, and the first answer counts" : null;
    if (wrong) problems.push(`line ${i + 1} ${wrong}: "${line}"`);
    else answers.set(id!, read.data!);
  });
  return { answers, problems };
}
const idOf = (q: Question) => `${q.step}.${q.number}`;
export const readAnswers = (text: string, book: Question[]) => readLines(text, new Set(book.map(idOf)));

const isRight = (q: Question, mine?: Letters) => mine !== undefined && mine.length === q.key.length && q.key.every((k) => mine.includes(k));
const add = <K,>(to: Map<K, Tally>, key: K, right: boolean) => {
  const t = to.get(key) ?? { right: 0, of: 0 };
  to.set(key, { right: t.right + Number(right), of: t.of + 1 });
};

export function score(book: Question[], { answers }: { answers: Map<string, Letters> }) {
  const steps: { step: number; right: number; of: number; unanswered: number[]; missed: { number: number; objective: string }[] }[] = [];
  const missing: number[] = [];
  const domains = new Map<number, Tally>();
  const objectives = new Map<string, Tally>();
  for (const step of new Set(book.map((q) => q.step))) {
    const questions = book.filter((q) => q.step === step);
    if (!questions.some((q) => answers.has(idOf(q)))) { missing.push(step); continue; }
    const wrong = questions.filter((q) => !isRight(q, answers.get(idOf(q))));
    for (const q of questions) {
      add(domains, q.domain, !wrong.includes(q));
      add(objectives, q.objective, !wrong.includes(q));
    }
    steps.push({ step, right: questions.length - wrong.length, of: questions.length, unanswered: questions.filter((q) => !answers.has(idOf(q))).map((q) => q.number), missed: wrong.map(({ number, objective }) => ({ number, objective })) });
  }
  return { steps, missing, domains, objectives };
}

/** The same seed always gives the same order (mulberry32). */
function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
function randomFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Within a domain every objective gets a question before any gets a second one. */
export function drawQuestions(book: Question[], seed: number): Question[] {
  const random = randomFrom(seed);
  const drawn = DRAW.flatMap((count, i) => {
    const pool = shuffled(book.filter((q) => q.domain === i + 1), random);
    const turn = (q: Question) => pool.filter((p) => p.objective === q.objective).indexOf(q);
    return pool.map((q) => ({ q, turn: turn(q) })).sort((a, b) => a.turn - b.turn).slice(0, count).map(({ q }) => q);
  });
  return shuffled(drawn, random);
}

export const sheet = (drawn: Question[], seed: number) => `# Diagnostic, seed ${seed}

35 questions, 60 minutes, no AI app open. At question 18 about 30 minutes should have passed. Write each answer on its own line in \`diagnostic-${seed}-answers.md\`, such as \`3: A\` or \`4: B, D\`.

${drawn.map((q, i) => `**${i + 1}.** ${q.text}`).join("\n\n")}
`;

export function grade(drawn: Question[], text: string) {
  const { answers, problems } = readLines(text, new Set(drawn.map((_, i) => String(i + 1))));
  const domains = new Map<number, Tally>();
  drawn.forEach((q, i) => add(domains, q.domain, isRight(q, answers.get(String(i + 1)))));
  const missed = drawn.flatMap((q, i) => (isRight(q, answers.get(String(i + 1))) ? [] : [{ number: i + 1, objective: q.objective, step: q.step }]));
  return { right: drawn.length - missed.length, domains, missed, unanswered: drawn.flatMap((_, i) => (answers.has(String(i + 1)) ? [] : [i + 1])), problems };
}
