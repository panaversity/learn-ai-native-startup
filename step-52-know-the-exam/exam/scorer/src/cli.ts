// Why: three commands. score writes readiness.md, draw writes a diagnostic, grade scores my answers to it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { askedBook, domainNames, EXAM, loadBook, objectiveNames } from "./files.ts";
import { drawQuestions, grade, readAnswers, score, sheet, type Tally } from "./scorer.ts";

const [command, seedText] = process.argv.slice(2);
const percent = (t?: Tally) => (t ? `${t.right} of ${t.of} | ${Math.round((100 * t.right) / t.of)}%` : "missing | ");
const book = loadBook();
const names = domainNames();
const stopAt = (problems: string[]) => {
  for (const p of problems) console.error(`Not counted, ${p}`);
  if (problems.length) process.exitCode = 1;
};

if (command === "score") {
  const book = askedBook();
  const read = readAnswers(readFileSync(join(EXAM, "my-answers.md"), "utf8"), book);
  const s = score(book, read);
  const byStep = new Map(s.steps.map((r) => [r.step, r]));
  const rows = [...new Set(book.map((q) => q.step))].map((step) => {
    const r = byStep.get(step);
    return r ? `| ${step} | ${percent(r)} | ${r.missed.map((m) => `${m.number} (${m.objective})`).join(", ")} | ${r.unanswered.join(", ")} |` : `| ${step} | missing | | | |`;
  });
  writeFileSync(join(EXAM, "readiness.md"), `# Readiness

Written by \`npm run score\` from \`my-answers.md\`. Don't edit it. **${s.steps.length} of 51 steps answered.** A step without answers is missing, and counts in no percentage. A question left out of a step that was begun counts as wrong.
${read.problems.length ? `\n**${read.problems.length} lines were not counted:** ${read.problems.join("; ")}\n` : ""}
## By domain

| Domain | Right | |
| --- | --- | --- |
${names.map((name, i) => `| ${i + 1}. ${name} | ${percent(s.domains.get(i + 1))} |`).join("\n")}

## By objective

| Objective | Right | |
| --- | --- | --- |
${[...objectiveNames()].map(([id, name]) => `| ${id} ${name} | ${percent(s.objectives.get(id))} |`).join("\n")}

## By step

| Step | Right | | Missed, with its objective | Left out |
| --- | --- | --- | --- | --- |
${rows.join("\n")}
`);
  console.log(`readiness.md: ${s.steps.length} steps answered, ${s.missing.length} missing`);
  stopAt(read.problems);
} else if (command === "draw" || command === "grade") {
  const seed = z.coerce.number().int().min(1).max(999_999).safeParse(seedText);
  if (!seed.success) throw new Error(`Give a seed from 1 to 999999, such as: npm run ${command} -- 42`);
  const drawn = drawQuestions(book, seed.data);
  if (command === "draw") {
    const file = `diagnostic-${seed.data}-questions.md`;
    if (existsSync(join(EXAM, file))) throw new Error(`${file} is there already`);
    writeFileSync(join(EXAM, file), sheet(drawn, seed.data));
    console.log(`${file} is written. Close every AI app before you open it`);
  } else {
    const result = grade(drawn, readFileSync(join(EXAM, `diagnostic-${seed.data}-answers.md`), "utf8"));
    console.log(`${result.right} of ${drawn.length} right, ${result.unanswered.length} left out\n`);
    for (const [i, name] of names.entries()) console.log(`${i + 1}. ${name}: ${percent(result.domains.get(i + 1)).replace(" | ", ", ")}`);
    console.log(`\nMissed: ${result.missed.map((m) => `${m.number} (${m.objective}, step ${m.step})`).join(", ") || "none"}`);
    stopAt(result.problems);
  }
} else {
  throw new Error("Use one of: npm run score, npm run draw -- <seed>, npm run grade -- <seed>");
}
