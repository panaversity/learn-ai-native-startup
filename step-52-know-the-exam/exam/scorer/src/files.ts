// Why: the only place that knows where the READMEs and the exam folder lie. It never opens step 54, where the mock exams are.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readBook } from "./scorer.ts";

export const ROOT = join(import.meta.dirname, "../../../..");
export const EXAM = join(import.meta.dirname, "../..");

const steps = () => readdirSync(ROOT).flatMap((name) => {
  const step = Number(/^step-(\d\d)-/.exec(name)?.[1]);
  return step >= 1 && step <= 51 ? [{ step, readme: join(ROOT, name, "README.md") }] : [];
}).sort((a, b) => a.step - b.step);

export const loadBook = () => readBook(steps().map(({ step, readme }) => [step, readFileSync(readme, "utf8")]));

/** The names of the eight domains, from the exam guide. */
export const domainNames = () => [...readFileSync(join(ROOT, "docs/pcsf-f-exam-guide.md"), "utf8").matchAll(/^### Domain \d\. (.+?) \(/gm)].map((m) => m[1]!);
/** The names of the 34 objectives, from the exam guide. */
export const objectiveNames = () => new Map([...readFileSync(join(ROOT, "docs/pcsf-f-exam-guide.md"), "utf8").matchAll(/^\*\*(\d\.\d{1,2}) (.+?)\*\* \(step/gm)].map((m) => [m[1]!, m[2]!]));
