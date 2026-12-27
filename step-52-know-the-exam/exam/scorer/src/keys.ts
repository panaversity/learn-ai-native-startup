import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { LetterSchema, parseLetters } from './letters.ts';

/** The steps whose practice-question keys the scorer reads: 1 to 51. */
export const DEFAULT_STEPS: readonly number[] = Array.from({ length: 51 }, (_, i) => i + 1);

/** One answer-key row parsed from a step README's "### Answers" section. */
export const KeyRowSchema = z
  .object({
    step: z.number().int().min(1).max(51),
    question: z.number().int().positive(),
    keys: z
      .array(LetterSchema)
      .min(1)
      .max(2)
      .refine((letters) => new Set(letters).size === letters.length, {
        message: 'a key cannot repeat a letter',
      })
      .refine((letters) => [...letters].sort().join('') === letters.join(''), {
        message: 'key letters must be stored in sorted order',
      }),
    domain: z.number().int().min(1).max(9),
    domainName: z.string().trim().min(1),
    objective: z.string().regex(/^[1-9]\d*\.\d+$/, 'objective must look like x.y'),
    objectiveTitle: z.string().trim().min(1),
  })
  .superRefine((row, ctx) => {
    const prefix = Number(row.objective.split('.')[0]);
    if (prefix !== row.domain) {
      ctx.addIssue({
        code: 'custom',
        path: ['objective'],
        message: `objective ${row.objective} does not belong to domain ${row.domain}`,
      });
    }
  });
export type KeyRow = z.infer<typeof KeyRowSchema>;

export interface KeyParseProblem {
  step: number;
  /** 1-based line in the step README, or 0 when the whole section is missing. */
  line: number;
  text: string;
  message: string;
}

export interface StepKeys {
  step: number;
  title: string;
  keys: KeyRow[];
  problems: KeyParseProblem[];
}

export interface LoadKeysResult {
  keys: KeyRow[];
  steps: StepKeys[];
  problems: KeyParseProblem[];
}

const DOMAIN_LINE = /\*Domain\s+(\d+),\s+([^(]+?)\s*\((\d+\.\d+)\s+([^)]+?)\)\.\*/;
const KEY_START = /^\*\*(\d+)\.\s+([^*]+?)\.\*\*\s*([\s\S]*)$/;

function normaliseNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

function parseBlock(
  step: number,
  block: string,
  line: number,
  seen: Map<number, number>,
): { row: KeyRow } | { problem: KeyParseProblem } {
  const problem = (message: string): { problem: KeyParseProblem } => ({
    problem: { step, line, text: block.trim(), message },
  });
  const match = KEY_START.exec(block.trim());
  if (!match) {
    return problem('answer row does not start with "**N. K.**" (N. K. or N. K1, K2)');
  }
  const question = Number(match[1]);
  const rawKey = (match[2] ?? '').trim();
  const rest = match[3] ?? '';
  const letters = parseLetters(rawKey);
  if (!letters) {
    return problem(`key "${rawKey}" is not one or two distinct letters A to D`);
  }
  const domainMatch = DOMAIN_LINE.exec(rest);
  if (!domainMatch) {
    return problem('no "*Domain d, <domain> (x.y <objective>).*" line found');
  }
  const domain = Number(domainMatch[1]);
  const row = {
    step,
    question,
    keys: letters,
    domain,
    domainName: (domainMatch[2] ?? '').trim(),
    objective: domainMatch[3] ?? '',
    objectiveTitle: (domainMatch[4] ?? '').trim(),
  };
  const parsed = KeyRowSchema.safeParse(row);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join('; ');
    return problem(`answer row failed validation: ${detail}`);
  }
  const previousLine = seen.get(question);
  if (previousLine !== undefined) {
    return problem(`duplicate question ${question}; the row on line ${previousLine} was kept`);
  }
  seen.set(question, line);
  return { row: parsed.data };
}

/**
 * Parse one step README: its title and every row in the "### Answers" section.
 * A row that does not match the expected form becomes a parse problem, never a guess.
 */
export function parseStepReadme(step: number, readme: string): StepKeys {
  const lines = normaliseNewlines(readme).split('\n');
  const titleLine = lines.find((line) => /^#\s+Step\s+\d+\s*:/.test(line));
  const titleMatch = titleLine ? /^#\s+Step\s+\d+\s*:\s*(.+?)\s*$/.exec(titleLine) : null;
  const title = titleMatch?.[1] ?? `Step ${step}`;

  const keys: KeyRow[] = [];
  const problems: KeyParseProblem[] = [];
  const answersIndex = lines.findIndex((line) => /^#{2,3}\s+Answers\s*$/.test(line));
  if (answersIndex === -1) {
    problems.push({
      step,
      line: 0,
      text: '',
      message: 'no "### Answers" section found in the step README',
    });
    return { step, title, keys, problems };
  }

  let endIndex = lines.length;
  for (let i = answersIndex + 1; i < lines.length; i += 1) {
    if (/^#{2,3}\s+/.test(lines[i] ?? '')) {
      endIndex = i;
      break;
    }
  }

  const seen = new Map<number, number>();
  let i = answersIndex + 1;
  while (i < endIndex) {
    if ((lines[i] ?? '').trim() === '') {
      i += 1;
      continue;
    }
    const start = i;
    const blockLines: string[] = [];
    while (i < endIndex && (lines[i] ?? '').trim() !== '') {
      blockLines.push(lines[i] ?? '');
      i += 1;
    }
    const block = blockLines.join('\n').trim();
    const firstLine = (blockLines[0] ?? '').trim();
    if (/^(<details>|<summary>|<\/details>)/.test(firstLine)) continue;
    const looksLikeAnswer = /^\*\*\d+\./.test(firstLine);
    const mentionsDomain = /\*Domain\s+\d+,/.test(block);
    if (!looksLikeAnswer && !mentionsDomain) continue;

    const result = parseBlock(step, block, start + 1, seen);
    if ('problem' in result) problems.push(result.problem);
    else keys.push(result.row);
  }

  return { step, title, keys, problems };
}

function stepDirectories(repoRoot: string): Map<number, string> {
  const dirs = new Map<number, string>();
  let entries;
  try {
    entries = readdirSync(repoRoot, { withFileTypes: true });
  } catch {
    return dirs;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const match = /^step-(\d{2})-/.exec(entry.name);
    if (!match) continue;
    const step = Number(match[1]);
    if (!dirs.has(step)) dirs.set(step, join(repoRoot, entry.name));
  }
  return dirs;
}

/** Path to the README of a step folder such as step-07-choose-your-vertical, or null. */
export function stepReadmePath(repoRoot: string, step: number, dirs?: Map<number, string>): string | null {
  const dir = (dirs ?? stepDirectories(repoRoot)).get(step);
  if (!dir) return null;
  const readme = join(dir, 'README.md');
  return existsSync(readme) ? readme : null;
}

/** Load and parse the "### Answers" sections of the requested steps under a repo root. */
export function loadStepKeys(repoRoot: string, steps: readonly number[] = DEFAULT_STEPS): LoadKeysResult {
  const dirs = stepDirectories(repoRoot);
  const stepResults: StepKeys[] = [];
  const keys: KeyRow[] = [];
  const problems: KeyParseProblem[] = [];
  for (const step of steps) {
    const readmePath = stepReadmePath(repoRoot, step, dirs);
    if (!readmePath) {
      const problem: KeyParseProblem = {
        step,
        line: 0,
        text: '',
        message: `step README.md not found for step ${step} (folder step-${String(step).padStart(2, '0')}-*)`,
      };
      problems.push(problem);
      stepResults.push({ step, title: `Step ${step}`, keys: [], problems: [problem] });
      continue;
    }
    const parsed = parseStepReadme(step, readFileSync(readmePath, 'utf8'));
    stepResults.push(parsed);
    keys.push(...parsed.keys);
    problems.push(...parsed.problems);
  }
  return { keys, steps: stepResults, problems };
}
