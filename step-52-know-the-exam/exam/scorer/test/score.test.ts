import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseAnswers } from '../src/answers.ts';
import type { KeyRow } from '../src/keys.ts';
import { buildReadiness, renderReadiness, runScore } from '../src/score.ts';

const DOMAIN_NAMES: Record<number, string> = {
  1: "The AI-Native Founder's Toolkit",
  2: 'Idea Validation and Customer Discovery',
  4: 'Building Universal AI Applications',
};

function key(
  step: number,
  question: number,
  keys: KeyRow['keys'],
  domain: number,
  objective: string,
  objectiveTitle: string,
): KeyRow {
  return {
    step,
    question,
    keys,
    domain,
    domainName: DOMAIN_NAMES[domain] ?? 'Unknown',
    objective,
    objectiveTitle,
  };
}

const KEYS: KeyRow[] = [
  key(1, 1, ['B'], 1, '1.1', 'Working with an AI Teammate Under Human Control'),
  key(1, 2, ['B', 'D'], 4, '4.7', 'Multi-Tenant Data on Neon and Better Auth'),
  key(2, 1, ['C'], 2, '2.1', 'Vertical, Beachhead and Business Model'),
];

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'pcsf-scorer-'));
  tempDirs.push(dir);
  return dir;
}

describe('buildReadiness: scoring', () => {
  it('scores a choose-one answer as right only when its single letter matches', () => {
    const right = buildReadiness(KEYS, parseAnswers('1.1: B\n').answers);
    expect(right.steps.find((s) => s.step === 1)).toMatchObject({ answered: 1, correct: 1 });

    const wrong = buildReadiness(KEYS, parseAnswers('1.1: A\n').answers);
    expect(wrong.steps.find((s) => s.step === 1)).toMatchObject({ answered: 1, correct: 0 });
  });

  it('scores a choose-two answer as right only when both letters match, in either order', () => {
    const inOrder = buildReadiness(KEYS, parseAnswers('1.2: B, D\n').answers);
    expect(inOrder.steps.find((s) => s.step === 1)?.correct).toBe(1);

    const reversed = buildReadiness(KEYS, parseAnswers('1.2: D, B\n').answers);
    expect(reversed.steps.find((s) => s.step === 1)?.correct).toBe(1);

    const oneOnly = buildReadiness(KEYS, parseAnswers('1.2: B\n').answers);
    expect(oneOnly.steps.find((s) => s.step === 1)?.correct).toBe(0);

    const oneWrong = buildReadiness(KEYS, parseAnswers('1.2: B, C\n').answers);
    expect(oneWrong.steps.find((s) => s.step === 1)?.correct).toBe(0);
  });

  it('marks an unanswered step as missing, and partial or complete steps as such', () => {
    const report = buildReadiness(KEYS, parseAnswers('1.1: B\n1.2: B, D\n').answers);
    expect(report.steps.find((s) => s.step === 1)).toMatchObject({
      total: 2,
      answered: 2,
      correct: 2,
      percent: 100,
      status: 'complete',
    });
    expect(report.steps.find((s) => s.step === 2)).toMatchObject({
      total: 1,
      answered: 0,
      correct: 0,
      percent: null,
      status: 'missing',
    });
    expect(report.missingSteps).toEqual([2]);
    expect(report.steps.find((s) => s.step === 2)?.title).toBe('Step 2');

    const partial = buildReadiness(KEYS, parseAnswers('1.1: A\n').answers);
    expect(partial.steps.find((s) => s.step === 1)).toMatchObject({
      answered: 1,
      correct: 0,
      percent: 0,
      status: 'partial',
    });
  });

  it('aggregates by domain and by objective, with unanswered counted as not right', () => {
    const report = buildReadiness(KEYS, parseAnswers('1.1: B\n1.2: B, C\n').answers);
    expect(report.domains.find((d) => d.domain === 1)).toMatchObject({ total: 1, answered: 1, correct: 1, percent: 100 });
    expect(report.domains.find((d) => d.domain === 4)).toMatchObject({ total: 1, answered: 1, correct: 0, percent: 0 });
    expect(report.domains.find((d) => d.domain === 2)).toMatchObject({ total: 1, answered: 0, correct: 0, percent: null });

    expect(report.objectives.find((o) => o.objective === '1.1')).toMatchObject({ total: 1, correct: 1, percent: 100 });
    expect(report.objectives.find((o) => o.objective === '4.7')).toMatchObject({ total: 1, correct: 0, percent: 0 });
    expect(report.objectives.find((o) => o.objective === '2.1')).toMatchObject({ total: 1, answered: 0, percent: null });
  });

  it('reports malformed and unknown answer lines in the report without counting or guessing them', () => {
    const parsed = parseAnswers('1.1: B\n1.2: B, D, A\n1.9: C\n');
    const report = buildReadiness(KEYS, parsed.answers, parsed.problems);
    expect(report.totalAnswered).toBe(1);
    expect(report.totalCorrect).toBe(1);
    expect(report.answerProblems).toHaveLength(2);
    expect(report.answerProblems.some((p) => p.message.includes('1.9'))).toBe(true);
  });

  it('renders readiness.md with summary, step, domain and objective tables and parse problems', () => {
    const parsed = parseAnswers('1.1: B\n1.2: B, D, A\n');
    const report = buildReadiness(KEYS, parsed.answers, parsed.problems);
    const md = renderReadiness(report);
    expect(md).toContain('# PCSF-F Readiness');
    expect(md).toContain('## Summary');
    expect(md).toContain('## By step');
    expect(md).toContain('## By domain');
    expect(md).toContain('## By objective');
    expect(md).toContain('## Missing steps');
    expect(md).toContain('| 2 | Step 2 | 1 | 0 | 0 | — | missing |');
    expect(md).toContain('Parse problems');
    expect(md).toContain('1.2');
  });
});

describe('runScore: files and paths', () => {
  it('reads README keys, scores my-answers.md, writes readiness.md and marks unanswered steps missing', () => {
    const root = makeTempDir();
    const write = (rel: string, text: string) => {
      const full = join(root, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, text);
    };
    write(
      'step-01-demo/README.md',
      `# Step 1: Demo One

### Answers

**1. B.** Synthetic. *Domain 1, The AI-Native Founder's Toolkit (1.1 Working with an AI Teammate Under Human Control).*

## Submission checklist
`,
    );
    write(
      'step-02-demo/README.md',
      `# Step 2: Demo Two

### Answers

**1. C.** Synthetic. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).*

## Submission checklist
`,
    );
    write('step-52-know-the-exam/exam/my-answers.md', '1.1: B\n');

    const result = runScore({ repoRoot: root, steps: [1, 2] });
    expect(result.keyCount).toBe(2);
    const out = readFileSync(result.outPath, 'utf8');
    expect(result.outPath).toBe(join(root, 'step-52-know-the-exam', 'exam', 'readiness.md'));
    expect(out).toContain('| 1 | Demo One | 1 | 1 | 1 | 100.0% | complete |');
    expect(out).toContain('| 2 | Demo Two | 1 | 0 | 0 | — | missing |');
    expect(out).toContain('Missing steps');
    expect(out).toContain('2');
  });

  it('treats a missing my-answers.md as empty answers with a reported problem, not a crash', () => {
    const root = makeTempDir();
    const result = runScore({ repoRoot: root, steps: [1] });
    expect(result.report.totalAnswered).toBe(0);
    expect(result.report.answerProblems.length).toBeGreaterThan(0);
    expect(readFileSync(result.outPath, 'utf8')).toContain('my-answers.md');
  });
});
