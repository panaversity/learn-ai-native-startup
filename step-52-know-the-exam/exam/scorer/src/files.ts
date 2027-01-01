// Why: the only place that knows where the READMEs and the exam folder lie. It never opens step 54, where the mock exams are.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { readBook } from "./scorer.ts";

export const ROOT = join(import.meta.dirname, "../../../..");
export const EXAM = join(import.meta.dirname, "../..");

const steps = () => readdirSync(ROOT).flatMap((name) => {
  const step = Number(/^step-(\d\d)-/.exec(name)?.[1]);
  return step >= 1 && step <= 51 ? [{ step, readme: join(ROOT, name, "README.md") }] : [];
}).sort((a, b) => a.step - b.step);

/**
 * The academy changed its questions in December 2026. These steps were answered before they reached this fork, on 1 January 2027,
 * so their answers are scored against the questions that were asked. Git still has them, and no copy lies in the fork.
 */
const BEFORE = { commit: "2e6b625aaa514c953f676c0d58fe75bce630b7e5", steps: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36] };
const asItWas = (readme: string) => execFileSync("git", ["show", `${BEFORE.commit}:${relative(ROOT, readme).replaceAll("\\", "/")}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24 });

/** The questions that were asked, for scoring my answers. */
export const askedBook = () => readBook(steps().map(({ step, readme }) => [step, BEFORE.steps.includes(step) ? asItWas(readme) : readFileSync(readme, "utf8")]));
/** Today's questions, for a diagnostic. */
export const loadBook = () => readBook(steps().map(({ step, readme }) => [step, readFileSync(readme, "utf8")]));

/** The names of the eight domains this academy teaches, from the exam guide. Domain 9 belongs to its Part II. */
export const domainNames = () => [...readFileSync(join(ROOT, "docs/pcsf-f-exam-guide.md"), "utf8").matchAll(/^### Domain \d\. (.+?) \(/gm)].slice(0, 8).map((m) => m[1]!);
/** The names of the 34 objectives, from the exam guide. */
export const objectiveNames = () => new Map([...readFileSync(join(ROOT, "docs/pcsf-f-exam-guide.md"), "utf8").matchAll(/^\*\*(\d\.\d{1,2}) (.+?)\*\* \(step/gm)].map((m) => [m[1]!, m[2]!]));
