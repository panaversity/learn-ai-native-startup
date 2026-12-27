import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { parseAnswers, type AnswerProblem, type AnswerRow } from './answers.ts';
import { DEFAULT_STEPS, loadStepKeys, type KeyParseProblem, type KeyRow } from './keys.ts';
import { sameLetters } from './letters.ts';

export type StepStatus = 'missing' | 'partial' | 'complete';

export interface StepScore {
  step: number;
  title: string;
  total: number;
  answered: number;
  correct: number;
  /** Percentage of the step's questions right; null when the step has no answers. */
  percent: number | null;
  status: StepStatus;
}

export interface DomainScore {
  domain: number;
  name: string;
  total: number;
  answered: number;
  correct: number;
  /** Percentage of the domain's questions right; null when nothing in it is answered. */
  percent: number | null;
}

export interface ObjectiveScore {
  objective: string;
  title: string;
  domain: number;
  total: number;
  answered: number;
  correct: number;
  /** Percentage of the objective's questions right; null when nothing in it is answered. */
  percent: number | null;
}

export interface ReadinessReport {
  steps: StepScore[];
  domains: DomainScore[];
  objectives: ObjectiveScore[];
  totalQuestions: number;
  totalAnswered: number;
  totalCorrect: number;
  keyProblems: KeyParseProblem[];
  answerProblems: AnswerProblem[];
  missingSteps: number[];
}

export const ANSWERS_RELATIVE_PATH = 'step-52-know-the-exam/exam/my-answers.md';
export const READINESS_RELATIVE_PATH = 'step-52-know-the-exam/exam/readiness.md';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function percentOrNull(correct: number, total: number, answered: number): number | null {
  if (answered === 0 || total === 0) return null;
  return round1((correct / total) * 100);
}

function compareObjectives(a: string, b: string): number {
  const [aDomain = 0, aPart = 0] = a.split('.').map(Number);
  const [bDomain = 0, bPart = 0] = b.split('.').map(Number);
  return aDomain - bDomain || aPart - bPart;
}

/**
 * Score the founder's answers against the parsed keys, by step, domain and objective.
 * A choose-two question is right only when both letters match, in any order.
 * An unanswered step is "missing"; an unanswered question counts as not right.
 */
export function buildReadiness(
  keys: readonly KeyRow[],
  answers: readonly AnswerRow[],
  answerProblems: readonly AnswerProblem[] = [],
  keyProblems: readonly KeyParseProblem[] = [],
  titles: ReadonlyMap<number, string> = new Map(),
): ReadinessReport {
  const problems: AnswerProblem[] = [...answerProblems];
  const keyByQuestion = new Map<string, KeyRow>();
  for (const key of keys) keyByQuestion.set(`${key.step}:${key.question}`, key);

  interface Tally {
    total: number;
    answered: number;
    correct: number;
  }
  const stepTally = new Map<number, Tally>();
  const domainTally = new Map<number, Tally & { name: string }>();
  const objectiveTally = new Map<string, Tally & { title: string; domain: number }>();

  for (const key of keys) {
    const stepEntry = stepTally.get(key.step) ?? { total: 0, answered: 0, correct: 0 };
    stepEntry.total += 1;
    stepTally.set(key.step, stepEntry);

    const domainEntry = domainTally.get(key.domain) ?? {
      name: key.domainName,
      total: 0,
      answered: 0,
      correct: 0,
    };
    domainEntry.total += 1;
    domainTally.set(key.domain, domainEntry);

    const objectiveEntry = objectiveTally.get(key.objective) ?? {
      title: key.objectiveTitle,
      domain: key.domain,
      total: 0,
      answered: 0,
      correct: 0,
    };
    objectiveEntry.total += 1;
    objectiveTally.set(key.objective, objectiveEntry);
  }

  const seenAnswers = new Set<string>();
  for (const answer of answers) {
    const id = `${answer.step}:${answer.question}`;
    const key = keyByQuestion.get(id);
    if (!key) {
      problems.push({
        line: 0,
        text: `${answer.step}.${answer.question}: ${answer.answers.join(', ')}`,
        message: `no practice question ${answer.step}.${answer.question} exists; the answer was not counted`,
      });
      continue;
    }
    if (seenAnswers.has(id)) continue;
    seenAnswers.add(id);

    const isCorrect = sameLetters(key.keys, answer.answers);
    const stepEntry = stepTally.get(key.step);
    if (stepEntry) {
      stepEntry.answered += 1;
      if (isCorrect) stepEntry.correct += 1;
    }
    const domainEntry = domainTally.get(key.domain);
    if (domainEntry) {
      domainEntry.answered += 1;
      if (isCorrect) domainEntry.correct += 1;
    }
    const objectiveEntry = objectiveTally.get(key.objective);
    if (objectiveEntry) {
      objectiveEntry.answered += 1;
      if (isCorrect) objectiveEntry.correct += 1;
    }
  }

  const steps: StepScore[] = [...stepTally.entries()]
    .sort(([a], [b]) => a - b)
    .map(([step, tally]) => {
      const status: StepStatus =
        tally.answered === 0 ? 'missing' : tally.answered === tally.total ? 'complete' : 'partial';
      return {
        step,
        title: titles.get(step) ?? `Step ${step}`,
        total: tally.total,
        answered: tally.answered,
        correct: tally.correct,
        percent: percentOrNull(tally.correct, tally.total, tally.answered),
        status,
      };
    });

  const domains: DomainScore[] = [...domainTally.entries()]
    .sort(([a], [b]) => a - b)
    .map(([domain, tally]) => ({
      domain,
      name: tally.name,
      total: tally.total,
      answered: tally.answered,
      correct: tally.correct,
      percent: percentOrNull(tally.correct, tally.total, tally.answered),
    }));

  const objectives: ObjectiveScore[] = [...objectiveTally.entries()]
    .sort(([a], [b]) => compareObjectives(a, b))
    .map(([objective, tally]) => ({
      objective,
      title: tally.title,
      domain: tally.domain,
      total: tally.total,
      answered: tally.answered,
      correct: tally.correct,
      percent: percentOrNull(tally.correct, tally.total, tally.answered),
    }));

  const totalQuestions = steps.reduce((sum, step) => sum + step.total, 0);
  const totalAnswered = steps.reduce((sum, step) => sum + step.answered, 0);
  const totalCorrect = steps.reduce((sum, step) => sum + step.correct, 0);

  return {
    steps,
    domains,
    objectives,
    totalQuestions,
    totalAnswered,
    totalCorrect,
    keyProblems: [...keyProblems],
    answerProblems: problems,
    missingSteps: steps.filter((step) => step.status === 'missing').map((step) => step.step),
  };
}

function formatPercent(percent: number | null): string {
  return percent === null ? '—' : `${percent.toFixed(1)}%`;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

function inlineText(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine === '') return '';
  const clipped = oneLine.length > 120 ? `${oneLine.slice(0, 117)}...` : oneLine;
  return ` \`${clipped.replace(/`/g, "'")}\``;
}

/** Render readiness.md: a short summary, tables by step, domain and objective, and any parse problems. */
export function renderReadiness(
  report: ReadinessReport,
  meta: { answersLabel?: string } = {},
): string {
  const lines: string[] = [];
  const answersLabel = meta.answersLabel ?? ANSWERS_RELATIVE_PATH;
  const overallAll = report.totalQuestions > 0 ? round1((report.totalCorrect / report.totalQuestions) * 100) : null;
  const overallAnswered =
    report.totalAnswered > 0 ? round1((report.totalCorrect / report.totalAnswered) * 100) : null;

  lines.push('# PCSF-F Readiness');
  lines.push('');
  lines.push(
    `Scores from the practice-question keys in the step READMEs (steps 1 to 51) against \`${answersLabel}\`.`,
  );
  lines.push(
    'A choose-two question counts as right only when both letters match, in any order. An unanswered question counts as not right; a step with no answers is marked **missing**.',
  );
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push(
    `- **Overall:** ${report.totalAnswered} of ${report.totalQuestions} questions answered, ${report.totalCorrect} correct (${formatPercent(overallAll)} of all questions; ${formatPercent(overallAnswered)} of answered).`,
  );
  const complete = report.steps.filter((step) => step.status === 'complete').length;
  const partial = report.steps.filter((step) => step.status === 'partial').length;
  lines.push(
    `- **Steps:** ${complete} complete, ${partial} partial, ${report.missingSteps.length} missing.`,
  );
  lines.push(`- **Key parse problems:** ${report.keyProblems.length}.`);
  lines.push(`- **Answer parse problems:** ${report.answerProblems.length}.`);
  lines.push('');

  lines.push('## By step');
  lines.push('');
  lines.push('| Step | Title | Questions | Answered | Correct | Score | Status |');
  lines.push('| --- | --- | ---: | ---: | ---: | ---: | --- |');
  for (const step of report.steps) {
    lines.push(
      `| ${step.step} | ${escapeCell(step.title)} | ${step.total} | ${step.answered} | ${step.correct} | ${formatPercent(step.percent)} | ${step.status} |`,
    );
  }
  lines.push('');

  lines.push('## By domain');
  lines.push('');
  lines.push('| Domain | Name | Questions | Answered | Correct | Score |');
  lines.push('| ---: | --- | ---: | ---: | ---: | ---: |');
  for (const domain of report.domains) {
    lines.push(
      `| ${domain.domain} | ${escapeCell(domain.name)} | ${domain.total} | ${domain.answered} | ${domain.correct} | ${formatPercent(domain.percent)} |`,
    );
  }
  lines.push('');
  lines.push('A score of — means no question in that row has been answered yet.');
  lines.push('');

  lines.push('## By objective');
  lines.push('');
  lines.push('| Objective | Title | Domain | Questions | Answered | Correct | Score |');
  lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const objective of report.objectives) {
    lines.push(
      `| ${objective.objective} | ${escapeCell(objective.title)} | ${objective.domain} | ${objective.total} | ${objective.answered} | ${objective.correct} | ${formatPercent(objective.percent)} |`,
    );
  }
  lines.push('');

  lines.push('## Missing steps');
  lines.push('');
  if (report.missingSteps.length === 0) {
    lines.push('None — every step has at least one answer.');
  } else {
    lines.push(`Steps with no answers: ${report.missingSteps.join(', ')}.`);
  }
  lines.push('');

  lines.push('## Parse problems');
  lines.push('');
  if (report.keyProblems.length === 0 && report.answerProblems.length === 0) {
    lines.push('None.');
  } else {
    if (report.keyProblems.length > 0) {
      lines.push('### Key rows not parsed');
      lines.push('');
      for (const problem of report.keyProblems) {
        lines.push(
          `- Step ${problem.step}, line ${problem.line}: ${problem.message}${inlineText(problem.text)}`,
        );
      }
      lines.push('');
    }
    if (report.answerProblems.length > 0) {
      lines.push('### Answer lines not scored');
      lines.push('');
      for (const problem of report.answerProblems) {
        const where = problem.line > 0 ? `line ${problem.line}` : 'answers file';
        lines.push(`- ${where}: ${problem.message}${inlineText(problem.text)}`);
      }
    }
  }
  lines.push('');
  return lines.join('\n');
}

function fromRepoRoot(repoRoot: string, path: string): string {
  return isAbsolute(path) ? path : resolve(repoRoot, path);
}

function displayPath(repoRoot: string, path: string): string {
  const rel = relative(repoRoot, path);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return path;
  return rel.split(sep).join('/');
}

export interface RunScoreOptions {
  repoRoot: string;
  /** Path relative to the repo root (or absolute). Defaults to the exam/my-answers.md path. */
  answersPath?: string;
  /** Path relative to the repo root (or absolute). Defaults to the exam/readiness.md path. */
  outPath?: string;
  steps?: readonly number[];
}

export interface RunScoreResult {
  report: ReadinessReport;
  outPath: string;
  keyCount: number;
  stepCount: number;
}

/** Read keys and answers, score them, and write readiness.md. */
export function runScore(options: RunScoreOptions): RunScoreResult {
  const repoRoot = resolve(options.repoRoot);
  const answersPath = fromRepoRoot(repoRoot, options.answersPath ?? ANSWERS_RELATIVE_PATH);
  const outPath = fromRepoRoot(repoRoot, options.outPath ?? READINESS_RELATIVE_PATH);
  const answersLabel = displayPath(repoRoot, answersPath);

  const keyResult = loadStepKeys(repoRoot, options.steps ?? DEFAULT_STEPS);
  const titles = new Map(keyResult.steps.map((step) => [step.step, step.title]));

  let answerRows: AnswerRow[] = [];
  const answerProblems: AnswerProblem[] = [];
  if (!existsSync(answersPath)) {
    answerProblems.push({
      line: 0,
      text: '',
      message: `answers file not found: ${answersLabel} (every step is shown as missing)`,
    });
  } else {
    const parsed = parseAnswers(readFileSync(answersPath, 'utf8'));
    answerRows = parsed.answers;
    answerProblems.push(...parsed.problems);
  }

  const report = buildReadiness(keyResult.keys, answerRows, answerProblems, keyResult.problems, titles);
  const markdown = renderReadiness(report, { answersLabel });
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, markdown, 'utf8');

  return {
    report,
    outPath,
    keyCount: keyResult.keys.length,
    stepCount: keyResult.steps.length,
  };
}
