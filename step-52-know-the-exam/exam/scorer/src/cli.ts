// Step 52 scorer: `npm run score`, `npm run draw -- <seed>`, `npm run score-diagnostic -- <seed>`.
// Paths are relative to the repo root, found from this file. It never reads the step-54 mock folders.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { parseKeys, parseQuestions, parseMyAnswers, score, drawDiagnostic, Letter, type Key, type Tally } from "./scorer.ts";

const EXAM = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROOT = join(EXAM, "..", "..");
const STEPS = Array.from({ length: 51 }, (_, i) => i + 1);

function readmes() {
  const dirs = readdirSync(ROOT).filter((d) => /^step-\d\d-/.test(d));
  const keys: Key[] = [], questions: ReturnType<typeof parseQuestions> = [];
  for (const step of STEPS) {
    const d = dirs.find((x) => x.startsWith(`step-${String(step).padStart(2, "0")}-`));
    if (!d) continue;
    const text = readFileSync(join(ROOT, d, "README.md"), "utf8");
    keys.push(...parseKeys(text, step)); questions.push(...parseQuestions(text, step));
  }
  return { keys, questions };
}
const pct = (t?: Tally) => (t ? `${t.right}/${t.of} (${Math.round((100 * t.right) / t.of)}%)` : "missing");

const [cmd, arg] = process.argv.slice(2);
const { keys, questions } = readmes();

if (cmd === "score") {
  const { answers, errors } = parseMyAnswers(readFileSync(join(EXAM, "my-answers.md"), "utf8"));
  if (errors.length) { for (const e of errors) console.error(`my-answers.md line ${e.line} not understood: ${e.text}`); process.exit(1); }
  const r = score(keys, answers, STEPS);
  const total = Object.values(r.steps).reduce((a, t) => ({ right: a.right + t.right, of: a.of + t.of }), { right: 0, of: 0 });
  const out = [`# Readiness: practice questions, steps 1 to 51`, ``, `> Written by the step-52 scorer (\`npm run score\`) from \`my-answers.md\` and the keys in each step's README. Keys read: ${keys.length}.`, ``,
    `**Overall: ${pct(total)}.** Missing steps: ${r.missing.length ? r.missing.join(", ") : "none"}.`, ``,
    `## By domain`, ``, `| Domain | Score |`, `| --- | --- |`, ...Object.keys(r.domains).sort().map((d) => `| ${d} | ${pct(r.domains[+d])} |`), ``,
    `## By objective`, ``, `| Objective | Score |`, `| --- | --- |`, ...Object.keys(r.objectives).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b, undefined, { numeric: true })).map((o) => `| ${o} | ${pct(r.objectives[o])} |`), ``,
    `## By step`, ``, `| Step | Score |`, `| --- | --- |`, ...STEPS.map((s) => `| ${s} | ${pct(r.steps[s])} |`), ``];
  writeFileSync(join(EXAM, "readiness.md"), out.join("\n"));
  console.log(`readiness.md written: ${pct(total)}`);
} else if (cmd === "draw") {
  const seed = z.coerce.number().int().parse(arg);
  const d = drawDiagnostic(keys, questions, seed);
  writeFileSync(join(EXAM, `diagnostic-${seed}-questions.md`), `# Diagnostic (seed ${seed}): 35 questions, 60 minutes\n\n> Close every AI app before you open this file. Write your answers in diagnostic-${seed}-answers.md, one per line: \`1: A\` or \`7: B, D\`.\n\n${d.markdown}\n`);
  writeFileSync(join(EXAM, `diagnostic-${seed}-map.json`), JSON.stringify(d.picked.map((k) => ({ step: k.step, n: k.n })), null, 1) + "\n");
  console.log(`diagnostic-${seed}-questions.md written (35 questions). Close every AI app before you open it.`);
} else if (cmd === "score-diagnostic") {
  const seed = z.coerce.number().int().parse(arg);
  const map = z.array(z.object({ step: z.number(), n: z.number() })).length(35).parse(JSON.parse(readFileSync(join(EXAM, `diagnostic-${seed}-map.json`), "utf8")));
  const file = join(EXAM, `diagnostic-${seed}-answers.md`);
  if (!existsSync(file)) { console.error(`${file} not found`); process.exit(1); }
  const tallies: Record<number, Tally> = {}; const wrong: number[] = []; const bad: string[] = [];
  const mine = new Map<number, string[]>();
  for (const l of readFileSync(file, "utf8").split("\n").map((x) => x.trim()).filter((x) => x && !x.startsWith("#") && !x.startsWith(">"))) {
    const m = l.match(/^(\d+):\s*([A-D])(?:\s*,\s*([A-D]))?$/);
    if (!m) { bad.push(l); continue; }
    mine.set(+m[1], [m[2], m[3]].filter(Boolean).map((x) => Letter.parse(x)));
  }
  if (bad.length) { console.error(`lines not understood: ${bad.join(" | ")}`); process.exit(1); }
  map.forEach((p, i) => {
    const k = keys.find((x) => x.step === p.step && x.n === p.n)!;
    const a = mine.get(i + 1) ?? [];
    const ok = a.length === k.key.length && [...a].sort().join() === [...k.key].sort().join();
    const t = (tallies[k.domain] ??= { right: 0, of: 0 }); t.of++; if (ok) t.right++; else wrong.push(i + 1);
  });
  const right = Object.values(tallies).reduce((a, t) => a + t.right, 0);
  const out = [`# Diagnostic ${seed}: score`, ``, `**${right} of 35 (${Math.round((100 * right) / 35)}%).** Wrong: ${wrong.join(", ") || "none"}.`, ``, `| Domain | Score |`, `| --- | --- |`, ...Object.keys(tallies).sort().map((d) => `| ${d} | ${pct(tallies[+d])} |`), ``];
  writeFileSync(join(EXAM, `diagnostic-${seed}-score.md`), out.join("\n"));
  console.log(out.join("\n"));
} else {
  console.error("usage: score | draw <seed> | score-diagnostic <seed>"); process.exit(1);
}
