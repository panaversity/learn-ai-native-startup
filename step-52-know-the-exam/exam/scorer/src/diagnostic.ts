import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import {
  parseDiagnosticAnswers,
  type AnswerProblem,
  type DiagnosticAnswerRow,
} from './answers.ts';
import {
  DEFAULT_STEPS,
  loadStepKeys,
  stepReadmePath,
  type KeyParseProblem,
  type KeyRow,
  type StepKeys,
} from './keys.ts';
import { sameLetters, type Letter } from './letters.ts';

/** Questions per domain in the 35-question diagnostic, for domains 1 to 8. */
export const DIAGNOSTIC_COUNTS: Readonly<Record<number, number>> = Object.freeze({
  1: 2,
  2: 4,
  3: 2,
  4: 17,
  5: 3,
  6: 2,
  7: 4,
  8: 1,
});

export const DIAGNOSTIC_TOTAL = 35;
export const DIAGNOSTIC_MINUTES = 60;

export const SEED_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** Validate a seed so it is safe in a file name and reproducible on the command line. */
export function validateSeed(seed: string): string {
  if (!SEED_PATTERN.test(seed)) {
    throw new Error(
      `seed "${seed}" must be 1 to 64 characters: letters, digits, hyphen or underscore, starting with a letter or digit`,
    );
  }
  return seed;
}

// ---------------------------------------------------------------------------
// Deterministic PRNG (no Math.random): FNV-1a seed hash + mulberry32
// ---------------------------------------------------------------------------

export function seedToUint32(seed: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i] as T;
    const b = copy[j] as T;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

// ---------------------------------------------------------------------------
// Practice-question blocks copied from each step README (before ### Answers)
// ---------------------------------------------------------------------------

export interface QuestionSource {
  step: number;
  question: number;
  /** The question block exactly as written in the README, starting with "**N.**". */
  raw: string;
}

export interface QuestionParseResult {
  questions: QuestionSource[];
  problems: KeyParseProblem[];
}

const QUESTION_START = /^\*\*(\d+)\.\*\*/;
const OPTION_LINE = /^- \*\*([A-D])\.\*\*\s+\S/;

/**
 * Parse the question blocks in a step README's "## Practice questions" section.
 * Only the text before "### Answers" is read, so no answer key or explanation
 * can enter a question block.
 */
export function parseQuestionBlocks(step: number, readme: string): QuestionParseResult {
  const lines = readme.replace(/\r\n?/g, '\n').split('\n');
  const questions: QuestionSource[] = [];
  const problems: KeyParseProblem[] = [];

  const practiceIndex = lines.findIndex((line) => /^##\s+Practice questions\s*$/.test(line));
  if (practiceIndex === -1) {
    problems.push({ step, line: 0, text: '', message: 'no "## Practice questions" section found in the step README' });
    return { questions, problems };
  }
  let answersIndex = lines.length;
  for (let i = practiceIndex + 1; i < lines.length; i += 1) {
    if (/^###\s+Answers\s*$/.test(lines[i] ?? '')) {
      answersIndex = i;
      break;
    }
    if (/^##\s+/.test(lines[i] ?? '')) {
      answersIndex = i;
      break;
    }
  }

  const starts: number[] = [];
  for (let i = practiceIndex + 1; i < answersIndex; i += 1) {
    if (QUESTION_START.test(lines[i] ?? '')) starts.push(i);
  }
  if (starts.length === 0) {
    problems.push({ step, line: practiceIndex + 1, text: '', message: 'no question blocks found in "## Practice questions"' });
    return { questions, problems };
  }

  const seen = new Set<number>();
  for (let s = 0; s < starts.length; s += 1) {
    const start = starts[s] as number;
    const end = s + 1 < starts.length ? (starts[s + 1] as number) : answersIndex;
    const blockLines = lines.slice(start, end);
    while (blockLines.length > 0 && (blockLines[blockLines.length - 1] ?? '').trim() === '') {
      blockLines.pop();
    }
    const raw = blockLines.join('\n');
    const numberMatch = QUESTION_START.exec(blockLines[0] ?? '');
    const question = Number(numberMatch?.[1]);
    if (!numberMatch || !Number.isInteger(question)) {
      problems.push({
        step,
        line: start + 1,
        text: blockLines[0] ?? '',
        message: 'question block does not start with "**N.**"',
      });
      continue;
    }
    const letters = blockLines
      .map((line) => OPTION_LINE.exec(line)?.[1])
      .filter((letter): letter is string => letter !== undefined);
    const expected = ['A', 'B', 'C', 'D'];
    const optionsOk =
      letters.length === 4 && expected.every((letter) => letters.includes(letter));
    if (!optionsOk) {
      problems.push({
        step,
        line: start + 1,
        text: blockLines[0] ?? '',
        message: `question ${question}: expected four options labelled A to D, found [${letters.join(', ')}]`,
      });
      continue;
    }
    if (seen.has(question)) {
      problems.push({
        step,
        line: start + 1,
        text: blockLines[0] ?? '',
        message: `duplicate question ${question} in the practice section`,
      });
      continue;
    }
    seen.add(question);
    questions.push({ step, question, raw });
  }

  return { questions, problems };
}

// ---------------------------------------------------------------------------
// Pool, seeded draw and rendering
// ---------------------------------------------------------------------------

export interface DiagnosticCandidate {
  key: KeyRow;
  raw: string;
}

export interface DiagnosticItem {
  /** Renumbered 1 to 35 in the diagnostic file. */
  number: number;
  step: number;
  originalQuestion: number;
  domain: number;
  domainName: string;
  objective: string;
  objectiveTitle: string;
  keys: Letter[];
  raw: string;
}

function compareNumbers(a: number, b: number): number {
  return a - b;
}

/**
 * Draw a diagnostic with the given per-domain counts. The same seed and the
 * same candidate pool always give the same questions in the same order.
 */
export function drawDiagnostic(
  candidates: readonly DiagnosticCandidate[],
  seed: string,
  counts: Readonly<Record<number, number>> = DIAGNOSTIC_COUNTS,
): DiagnosticItem[] {
  const rng = mulberry32(seedToUint32(seed));
  const domains = Object.keys(counts)
    .map(Number)
    .sort(compareNumbers);
  const picked: DiagnosticCandidate[] = [];

  for (const domain of domains) {
    const need = counts[domain] ?? 0;
    if (need <= 0) continue;
    const pool = candidates.filter((candidate) => candidate.key.domain === domain);
    if (pool.length < need) {
      throw new Error(
        `diagnostic cannot be drawn: domain ${domain} needs ${need} questions but only ${pool.length} are available`,
      );
    }
    picked.push(...shuffled(pool, rng).slice(0, need));
  }

  return shuffled(picked, rng).map((candidate, index) => ({
    number: index + 1,
    step: candidate.key.step,
    originalQuestion: candidate.key.question,
    domain: candidate.key.domain,
    domainName: candidate.key.domainName,
    objective: candidate.key.objective,
    objectiveTitle: candidate.key.objectiveTitle,
    keys: [...candidate.key.keys],
    raw: candidate.raw,
  }));
}

/** Render the questions file: renumbered 1 to 35, copied from the READMEs, with no answers or explanations. */
export function renderDiagnosticQuestions(items: readonly DiagnosticItem[], seed: string): string {
  const lines: string[] = [];
  lines.push(`# PCSF-F Diagnostic (seed: \`${seed}\`)`);
  lines.push('');
  lines.push(
    `**${items.length} questions · ${DIAGNOSTIC_MINUTES} minutes · closed book.** No notes, no AI apps and no other browser tabs. Each question says whether to choose one or two options.`,
  );
  lines.push('');
  lines.push(
    'Write your answers on paper or in a plain text file as you go, one line per question: `number: letter` for a choose-one question, or `number: letter, letter` for a choose-two question.',
  );
  lines.push('');
  lines.push('This file has no answer keys and no explanations. Score it only after the time is up:');
  lines.push('');
  lines.push('```text');
  lines.push(
    `npm run score-diagnostic -- --seed ${seed} --answers step-52-know-the-exam/exam/diagnostic-${seed}-answers.md`,
  );
  lines.push('```');
  lines.push('');
  lines.push('---');
  lines.push('');
  for (const item of items) {
    lines.push(item.raw.replace(QUESTION_START, `**${item.number}.**`).trimEnd());
    lines.push('');
    lines.push('---');
    lines.push('');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

// ---------------------------------------------------------------------------
// Loading the pool from the repo's step READMEs
// ---------------------------------------------------------------------------

export interface DiagnosticPool {
  candidates: DiagnosticCandidate[];
  problems: KeyParseProblem[];
  keys: KeyRow[];
  steps: StepKeys[];
}

/** Load keys and question text from steps 1 to 51 and pair them into drawable candidates. */
export function loadDiagnosticPool(
  repoRoot: string,
  steps: readonly number[] = DEFAULT_STEPS,
): DiagnosticPool {
  const keyResult = loadStepKeys(repoRoot, steps);
  const problems: KeyParseProblem[] = [...keyResult.problems];
  const candidates: DiagnosticCandidate[] = [];

  for (const stepResult of keyResult.steps) {
    const readmePath = stepReadmePath(repoRoot, stepResult.step);
    if (!readmePath) continue;
    const parsed = parseQuestionBlocks(stepResult.step, readFileSync(readmePath, 'utf8'));
    problems.push(...parsed.problems);
    const byQuestion = new Map(parsed.questions.map((question) => [question.question, question]));
    const keyed = new Set<number>();
    for (const key of stepResult.keys) {
      keyed.add(key.question);
      const source = byQuestion.get(key.question);
      if (!source) {
        problems.push({
          step: stepResult.step,
          line: 0,
          text: '',
          message: `key for question ${key.question} has no matching question block`,
        });
        continue;
      }
      candidates.push({ key, raw: source.raw });
    }
    for (const question of parsed.questions) {
      if (!keyed.has(question.question)) {
        problems.push({
          step: stepResult.step,
          line: 0,
          text: '',
          message: `question ${question.question} has no matching key`,
        });
      }
    }
  }

  return { candidates, problems, keys: keyResult.keys, steps: keyResult.steps };
}

// ---------------------------------------------------------------------------
// Files and scoring a diagnostic
// ---------------------------------------------------------------------------

export function diagnosticQuestionsRelativePath(seed: string): string {
  return `step-52-know-the-exam/exam/diagnostic-${seed}-questions.md`;
}

export function diagnosticAnswersRelativePath(seed: string): string {
  return `step-52-know-the-exam/exam/diagnostic-${seed}-answers.md`;
}

export function diagnosticScoreRelativePath(seed: string): string {
  return `step-52-know-the-exam/exam/diagnostic-${seed}-score.md`;
}

function fromRepoRoot(repoRoot: string, path: string): string {
  return isAbsolute(path) ? path : resolve(repoRoot, path);
}

function displayPath(repoRoot: string, path: string): string {
  const rel = relative(repoRoot, path);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return path;
  return rel.split(sep).join('/');
}

export interface RunDiagnosticOptions {
  repoRoot: string;
  seed: string;
  /** Path relative to the repo root (or absolute). */
  outPath?: string;
}

export interface RunDiagnosticResult {
  items: DiagnosticItem[];
  outPath: string;
  problems: KeyParseProblem[];
}

/** Draw the seeded 35-question diagnostic and write diagnostic-<seed>-questions.md. */
export function runDiagnostic(options: RunDiagnosticOptions): RunDiagnosticResult {
  const seed = validateSeed(options.seed);
  const repoRoot = resolve(options.repoRoot);
  const pool = loadDiagnosticPool(repoRoot);
  if (pool.problems.length > 0) {
    const first = pool.problems[0];
    throw new Error(
      `the step READMEs could not be read cleanly (${pool.problems.length} problem(s); first: step ${first?.step}, ${first?.message})`,
    );
  }
  const items = drawDiagnostic(pool.candidates, seed);
  const outPath = fromRepoRoot(repoRoot, options.outPath ?? diagnosticQuestionsRelativePath(seed));
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, renderDiagnosticQuestions(items, seed), 'utf8');
  return { items, outPath, problems: pool.problems };
}

export interface DiagnosticDomainScore {
  domain: number;
  name: string;
  total: number;
  answered: number;
  correct: number;
  /** Percentage of the domain's diagnostic questions right; null when none are answered. */
  percent: number | null;
}

export interface DiagnosticMiss {
  number: number;
  domain: number;
  objective: string;
  objectiveTitle: string;
  result: 'unanswered' | 'incorrect';
}

export interface DiagnosticScore {
  domains: DiagnosticDomainScore[];
  total: number;
  answered: number;
  correct: number;
  percent: number | null;
  missed: DiagnosticMiss[];
  problems: AnswerProblem[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Score renumbered diagnostic answers against the drawn items, by domain. */
export function scoreDiagnostic(
  items: readonly DiagnosticItem[],
  answers: readonly DiagnosticAnswerRow[],
  problems: readonly AnswerProblem[] = [],
): DiagnosticScore {
  const allProblems: AnswerProblem[] = [...problems];
  const byNumber = new Map(items.map((item) => [item.number, item]));
  const answerByNumber = new Map<number, DiagnosticAnswerRow>();
  const seen = new Set<number>();

  for (const answer of answers) {
    if (!byNumber.has(answer.question)) {
      allProblems.push({
        line: 0,
        text: `${answer.question}: ${answer.answers.join(', ')}`,
        message: `no diagnostic question ${answer.question} exists; the answer was not counted`,
      });
      continue;
    }
    if (seen.has(answer.question)) continue;
    seen.add(answer.question);
    answerByNumber.set(answer.question, answer);
  }

  interface Tally {
    name: string;
    total: number;
    answered: number;
    correct: number;
  }
  const tallies = new Map<number, Tally>();
  const missed: DiagnosticMiss[] = [];
  let answeredTotal = 0;
  let correctTotal = 0;

  for (const item of items) {
    const tally = tallies.get(item.domain) ?? {
      name: item.domainName,
      total: 0,
      answered: 0,
      correct: 0,
    };
    tally.total += 1;
    const answer = answerByNumber.get(item.number);
    if (answer) {
      tally.answered += 1;
      answeredTotal += 1;
      if (sameLetters(item.keys, answer.answers)) {
        tally.correct += 1;
        correctTotal += 1;
      } else {
        missed.push({
          number: item.number,
          domain: item.domain,
          objective: item.objective,
          objectiveTitle: item.objectiveTitle,
          result: 'incorrect',
        });
      }
    } else {
      missed.push({
        number: item.number,
        domain: item.domain,
        objective: item.objective,
        objectiveTitle: item.objectiveTitle,
        result: 'unanswered',
      });
    }
    tallies.set(item.domain, tally);
  }

  const domains: DiagnosticDomainScore[] = [...tallies.entries()]
    .sort(([a], [b]) => a - b)
    .map(([domain, tally]) => ({
      domain,
      name: tally.name,
      total: tally.total,
      answered: tally.answered,
      correct: tally.correct,
      percent: tally.answered === 0 ? null : round1((tally.correct / tally.total) * 100),
    }));

  const total = items.length;
  return {
    domains,
    total,
    answered: answeredTotal,
    correct: correctTotal,
    percent: answeredTotal === 0 || total === 0 ? null : round1((correctTotal / total) * 100),
    missed,
    problems: allProblems,
  };
}

/** Render diagnostic-<seed>-score.md: a score by domain and the objectives missed, without answer letters. */
export function renderDiagnosticScore(score: DiagnosticScore, seed: string): string {
  const lines: string[] = [];
  const format = (percent: number | null) => (percent === null ? '—' : `${percent.toFixed(1)}%`);
  const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

  lines.push(`# Diagnostic score — seed \`${seed}\``);
  lines.push('');
  lines.push(
    'Answers to the 35-question diagnostic, scored by domain. A choose-two question is right only when both letters match, in any order.',
  );
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push(
    `- **Overall:** ${score.answered} of ${score.total} questions answered, ${score.correct} correct (${format(score.percent)} of all questions).`,
  );
  lines.push(`- **Malformed or unused answer lines:** ${score.problems.length}.`);
  lines.push('');
  lines.push('## By domain');
  lines.push('');
  lines.push('| Domain | Name | Questions | Answered | Correct | Score |');
  lines.push('| ---: | --- | ---: | ---: | ---: | ---: |');
  for (const domain of score.domains) {
    lines.push(
      `| ${domain.domain} | ${cell(domain.name)} | ${domain.total} | ${domain.answered} | ${domain.correct} | ${format(domain.percent)} |`,
    );
  }
  lines.push('');
  lines.push('A score of — means no question in that domain has been answered yet.');
  lines.push('');
  lines.push('## Missed questions');
  lines.push('');
  if (score.missed.length === 0) {
    lines.push('None.');
  } else {
    lines.push('| Question | Domain | Objective | Result |');
    lines.push('| ---: | ---: | --- | --- |');
    for (const miss of score.missed) {
      lines.push(
        `| ${miss.number} | ${miss.domain} | ${cell(`${miss.objective} ${miss.objectiveTitle}`)} | ${miss.result} |`,
      );
    }
  }
  lines.push('');
  lines.push('## Malformed or unused answer lines');
  lines.push('');
  if (score.problems.length === 0) {
    lines.push('None.');
  } else {
    for (const problem of score.problems) {
      const where = problem.line > 0 ? `line ${problem.line}` : 'answers file';
      const text = problem.text.replace(/\s+/g, ' ').trim();
      lines.push(`- ${where}: ${problem.message}${text ? ` \`${text.replace(/`/g, "'")}\`` : ''}`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

export interface RunScoreDiagnosticOptions {
  repoRoot: string;
  seed: string;
  /** Path relative to the repo root (or absolute). Defaults to exam/diagnostic-<seed>-answers.md. */
  answersPath?: string;
  /** Path relative to the repo root (or absolute). Defaults to exam/diagnostic-<seed>-score.md. */
  outPath?: string;
}

export interface RunScoreDiagnosticResult {
  score: DiagnosticScore;
  outPath: string;
  answersPath: string;
  itemCount: number;
}

/** Read the founder's diagnostic answers, score them by domain, and write diagnostic-<seed>-score.md. */
export function runScoreDiagnostic(options: RunScoreDiagnosticOptions): RunScoreDiagnosticResult {
  const seed = validateSeed(options.seed);
  const repoRoot = resolve(options.repoRoot);
  const pool = loadDiagnosticPool(repoRoot);
  if (pool.problems.length > 0) {
    const first = pool.problems[0];
    throw new Error(
      `the step READMEs could not be read cleanly (${pool.problems.length} problem(s); first: step ${first?.step}, ${first?.message})`,
    );
  }
  const items = drawDiagnostic(pool.candidates, seed);
  const answersPath = fromRepoRoot(repoRoot, options.answersPath ?? diagnosticAnswersRelativePath(seed));
  const outPath = fromRepoRoot(repoRoot, options.outPath ?? diagnosticScoreRelativePath(seed));

  let answers: DiagnosticAnswerRow[] = [];
  const problems: AnswerProblem[] = [];
  if (!existsSync(answersPath)) {
    problems.push({
      line: 0,
      text: '',
      message: `answers file not found: ${displayPath(repoRoot, answersPath)} (every question is shown as unanswered)`,
    });
  } else {
    const parsed = parseDiagnosticAnswers(readFileSync(answersPath, 'utf8'), items.length);
    answers = parsed.answers;
    problems.push(...parsed.problems);
  }

  const score = scoreDiagnostic(items, answers, problems);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, renderDiagnosticScore(score, seed), 'utf8');
  return { score, outPath, answersPath, itemCount: items.length };
}
