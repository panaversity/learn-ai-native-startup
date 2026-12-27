import { z } from "zod";

export type WorkerAnswer = { category: string; reason: string };

const answerSchema = z.object({ category: z.string().min(1), reason: z.string().min(1) });

/**
 * The worker is asked to end with one JSON line. Find the last line that is a
 * valid answer, so prose before it is fine and a broken line is never guessed.
 */
export function parseWorkerAnswer(output: string): WorkerAnswer {
  const lines = output.trim().split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = (lines[i] ?? "").trim();
    if (!line.startsWith("{")) continue;
    try {
      const parsed = answerSchema.safeParse(JSON.parse(line));
      if (parsed.success) return parsed.data;
    } catch {
      // Not JSON: keep looking further up.
    }
  }
  throw new Error(`No answer line {"category","reason"} found in: ${output.slice(0, 160)}`);
}

export type Check = { pass: boolean; score: number; reason: string };

/** How two category answers are compared: case, punctuation and spacing are ignored. */
export function normalizeCategory(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * The same category, written differently: "5100", "5100 - Cost of goods sold" and
 * "5100: ingredients" all name account 5100; "5101" never does. A different code is
 * a different answer, however similar the words.
 */
export function sameCategory(answer: string, expected: string): boolean {
  const a = normalizeCategory(answer);
  const e = normalizeCategory(expected);
  if (a === e) return true;
  // A more specific answer that starts with the expected one ("5100 cost of goods sold" for "5100").
  if (a.startsWith(`${e} `)) return true;
  // A code-only answer when the expected adds words ("5100" for "5100 cost of goods sold").
  if (/^\d+$/.test(a) && e.startsWith(`${a} `)) return true;
  // The first segment is the code when the answer is "code - name - detail".
  const firstSegment = (text: string) => normalizeCategory(text.split(/[-:;|,–]/)[0] ?? text);
  return firstSegment(answer) === firstSegment(expected);
}

/**
 * The code check: the category must be right, compared by its code or first name,
 * not by exact spelling. It refuses to pass an empty expected answer, so an
 * unfilled golden set fails loudly instead of silently scoring.
 */
export function checkCategory(output: string, expected: string): Check {
  if (expected.trim() === "") {
    return {
      pass: false,
      score: 0,
      reason: "NEEDS HUMAN: golden/cases.jsonl has no expected answer for this case yet.",
    };
  }
  let answer: WorkerAnswer;
  try {
    answer = parseWorkerAnswer(output);
  } catch (error) {
    return { pass: false, score: 0, reason: (error as Error).message };
  }
  const pass = sameCategory(answer.category, expected);
  return {
    pass,
    score: pass ? 1 : 0,
    reason: pass
      ? `Category ${answer.category} is right.`
      : `Category ${answer.category} is wrong; the right one is ${expected}.`,
  };
}

export function formatUsd(microUsd: number): string {
  return `$${(microUsd / 1e6).toFixed(6)}`;
}
