import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { AnswerRow } from '../src/answers.ts';
import {
  DIAGNOSTIC_COUNTS,
  DIAGNOSTIC_TOTAL,
  drawDiagnostic,
  loadDiagnosticPool,
  parseQuestionBlocks,
  renderDiagnosticQuestions,
  renderDiagnosticScore,
  scoreDiagnostic,
  type DiagnosticCandidate,
} from '../src/diagnostic.ts';
import { loadStepKeys, parseStepReadme, type KeyRow } from '../src/keys.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../../../..');

const DOMAIN_NAMES: Record<number, string> = {
  1: "The AI-Native Founder's Toolkit",
  2: 'Idea Validation and Customer Discovery',
  3: 'Market Entry and Defensibility',
  4: 'Building Universal AI Applications',
  5: 'Trust: Security, Compliance and Honest Evidence',
  6: 'Product-Market Fit',
  7: 'Unit Economics, Pricing and Growth',
  8: 'Scaling a Company That Runs Without Its Founder',
};

/** A synthetic pool large enough to draw every domain's count several times over. */
function syntheticCandidates(): DiagnosticCandidate[] {
  const candidates: DiagnosticCandidate[] = [];
  for (let domain = 1; domain <= 8; domain += 1) {
    const need = DIAGNOSTIC_COUNTS[domain] ?? 0;
    for (let i = 1; i <= need + 4; i += 1) {
      const question = i;
      const id = `d${domain}-q${i}`;
      const key: KeyRow = {
        step: domain,
        question,
        keys: domain === 4 ? ['A', 'C'] : ['A'],
        domain,
        domainName: DOMAIN_NAMES[domain] ?? 'Unknown',
        objective: `${domain}.1`,
        objectiveTitle: `Objective ${domain}.1`,
      };
      const raw = [
        `**${question}.** Synthetic question ${id}. *Choose one.*`,
        '',
        `- **A.** Option A for ${id}`,
        `- **B.** Option B for ${id}`,
        `- **C.** Option C for ${id}`,
        `- **D.** Option D for ${id}`,
      ].join('\n');
      candidates.push({ key, raw });
    }
  }
  return candidates;
}

describe('diagnostic drawing', () => {
  it('uses domain counts 2,4,2,17,3,2,4,1 that sum to 35', () => {
    expect(DIAGNOSTIC_COUNTS).toEqual({ 1: 2, 2: 4, 3: 2, 4: 17, 5: 3, 6: 2, 7: 4, 8: 1 });
    expect(Object.values(DIAGNOSTIC_COUNTS).reduce((a, b) => a + b, 0)).toBe(35);
    expect(DIAGNOSTIC_TOTAL).toBe(35);
  });

  it('draws exactly 35 questions with the guide counts for domains 1 to 8, renumbered 1 to 35', () => {
    const items = drawDiagnostic(syntheticCandidates(), 'seed-a');
    expect(items).toHaveLength(35);
    expect(items.map((q) => q.number)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
    for (let domain = 1; domain <= 8; domain += 1) {
      expect(items.filter((q) => q.domain === domain)).toHaveLength(DIAGNOSTIC_COUNTS[domain] ?? 0);
    }
    expect(new Set(items.map((q) => `${q.step}:${q.originalQuestion}`)).size).toBe(35);
  });

  it('is deterministic: the same seed gives the same set in the same order', () => {
    const candidates = syntheticCandidates();
    const first = drawDiagnostic(candidates, 'my-seed');
    const second = drawDiagnostic(candidates, 'my-seed');
    expect(second.map((q) => `${q.step}:${q.originalQuestion}`)).toEqual(
      first.map((q) => `${q.step}:${q.originalQuestion}`),
    );
    expect(second.map((q) => q.raw)).toEqual(first.map((q) => q.raw));
  });

  it('gives a different selection for a different seed', () => {
    const candidates = syntheticCandidates();
    const a = drawDiagnostic(candidates, 'seed-a');
    const b = drawDiagnostic(candidates, 'seed-b');
    expect(b.map((q) => `${q.step}:${q.originalQuestion}`)).not.toEqual(
      a.map((q) => `${q.step}:${q.originalQuestion}`),
    );
  });

  it('throws a clear error when a domain pool is too small', () => {
    const tiny = syntheticCandidates().filter((c) => c.key.domain !== 4);
    expect(() => drawDiagnostic(tiny, 'seed-a')).toThrow(/domain 4/i);
  });
});

describe('diagnostic question file: no answers or explanations leak', () => {
  it('copies question text and options, renumbered, with no answer section, key lines or explanations', () => {
    const readme = `# Step 7: Demo

## Practice questions

**1.** Synthetic stem one. *Choose one.*

- **A.** Alpha one
- **B.** Beta one
- **C.** Gamma one
- **D.** Delta one

**2.** Synthetic stem two. *Choose two.*

- **A.** Alpha two
- **B.** Beta two
- **C.** Gamma two
- **D.** Delta two

### Answers

<details>
<summary>Open the answers</summary>

**1. B.** ANSWER-EXPLANATION-SENTINEL one. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).* Re-read: [Key concepts](#key-concepts)

**2. A, C.** ANSWER-EXPLANATION-SENTINEL two. *Domain 4, Building Universal AI Applications (4.7 Multi-Tenant Data on Neon and Better Auth).* Re-read: [Key concepts](#key-concepts)

</details>

## Submission checklist
`;
    const parsed = parseQuestionBlocks(7, readme);
    expect(parsed.problems).toEqual([]);
    expect(parsed.questions).toHaveLength(2);

    // The last question's block must stop at ### Answers, so its raw text holds no explanation.
    expect(parsed.questions[1]!.raw).not.toContain('ANSWER-EXPLANATION-SENTINEL');

    const keysParsed = parseStepReadme(7, readme);
    expect(keysParsed.problems).toEqual([]);
    const candidates: DiagnosticCandidate[] = keysParsed.keys.map((key, index) => ({
      key,
      raw: parsed.questions[index]!.raw,
    }));
    // Draw only these two questions so the rendered file is built from the fixture alone.
    const items = drawDiagnostic(candidates, 'leak-check', { 2: 1, 4: 1 });
    const md = renderDiagnosticQuestions(items, 'leak-check');

    expect(md).toContain('Synthetic stem one.');
    expect(md).toContain('Synthetic stem two.');
    expect(md).toContain('- **A.** Alpha two');
    expect(md).not.toContain('ANSWER-EXPLANATION-SENTINEL');
    expect(md).not.toContain('### Answers');
    expect(md).not.toContain('<details>');
    expect(md).not.toMatch(/\*Domain \d+,/);
    expect(md).not.toMatch(/^\*\*\d+\.\s+[A-D](?:,\s*[A-D])?\.\*\*/m);
    expect(md).not.toMatch(/\bRe-read:/);

    const stems = [...md.matchAll(/^\*\*(\d+)\.\*\*/gm)].map((m) => Number(m[1]));
    expect(stems).toEqual([1, 2]);
    expect([...md.matchAll(/^- \*\*([A-D])\.\*\*/gm)]).toHaveLength(8);
  });
});

describe('score-diagnostic', () => {
  it('scores answers to the drawn diagnostic by domain, with choose-two all-or-nothing', () => {
    const items = drawDiagnostic(syntheticCandidates(), 'score-seed');
    // Answer every question correctly except question 1 (wrong) and question 2 (choose-one wrong letter).
    const answers: AnswerRow[] = items.slice(2).map((q) => ({ step: q.step, question: q.number, answers: q.keys }));
    const result = scoreDiagnostic(items, answers, []);
    expect(result.total).toBe(35);
    expect(result.answered).toBe(33);
    expect(result.correct).toBe(33);
    expect(result.missed.map((m) => m.number)).toEqual([1, 2]);

    const domainOfQ1 = items[0]!.domain;
    const row = result.domains.find((d) => d.domain === domainOfQ1)!;
    expect(row.total).toBe(DIAGNOSTIC_COUNTS[domainOfQ1]);
    expect(row.correct).toBe(row.total - 1);
    expect(result.domains.reduce((sum, d) => sum + d.total, 0)).toBe(35);
  });

  it('never awards a point for a half-right choose-two answer', () => {
    const items = drawDiagnostic(syntheticCandidates(), 'half-seed');
    const two = items.find((q) => q.domain === 4)!;
    const answers: AnswerRow[] = items.map((q) => {
      if (q.number === two.number) return { step: q.step, question: q.number, answers: [q.keys[0]!] };
      return { step: q.step, question: q.number, answers: q.keys };
    });
    const result = scoreDiagnostic(items, answers, []);
    expect(result.correct).toBe(34);
    expect(result.missed.map((m) => m.number)).toEqual([two.number]);
  });

  it('renders a score-by-domain table and missed objectives without answer letters', () => {
    const items = drawDiagnostic(syntheticCandidates(), 'md-seed');
    const result = scoreDiagnostic(items, [], []);
    const md = renderDiagnosticScore(result, 'md-seed');
    expect(md).toContain('# Diagnostic score');
    expect(md).toContain('| Domain | Name | Questions | Answered | Correct | Score |');
    expect(md).toContain('md-seed');
    expect(md).not.toMatch(/\| 1 \| Synthetic/);
    expect(md).not.toMatch(/\*\*\d+\.\s+[A-D]/);
  });
});

describe('the real repo (steps 1 to 51)', () => {
  it('parses every step README with no problems and draws 35 questions in the guide counts', () => {
    const keysResult = loadStepKeys(REPO_ROOT);
    expect(keysResult.problems).toEqual([]);
    expect(keysResult.steps).toHaveLength(51);
    expect(keysResult.keys.length).toBeGreaterThanOrEqual(500);

    const pool = loadDiagnosticPool(REPO_ROOT);
    expect(pool.problems).toEqual([]);
    expect(pool.candidates).toHaveLength(keysResult.keys.length);

    const items = drawDiagnostic(pool.candidates, 'step52-check');
    expect(items).toHaveLength(35);
    for (let domain = 1; domain <= 8; domain += 1) {
      expect(items.filter((q) => q.domain === domain)).toHaveLength(DIAGNOSTIC_COUNTS[domain] ?? 0);
    }
    const md = renderDiagnosticQuestions(items, 'step52-check');
    expect([...md.matchAll(/^\*\*(\d+)\.\*\*/gm)]).toHaveLength(35);
    expect([...md.matchAll(/^- \*\*[A-D]\.\*\*/gm)]).toHaveLength(140);
    expect(md).not.toContain('### Answers');
    expect(md).not.toMatch(/\*Domain \d+,/);
  });
});
