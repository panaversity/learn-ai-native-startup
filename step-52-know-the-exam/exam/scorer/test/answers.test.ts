import { describe, expect, it } from 'vitest';
import { parseAnswers, parseDiagnosticAnswers } from '../src/answers.ts';

describe('parseAnswers: the founder answer file', () => {
  it('parses one-line answers in step.question form, including choose-two', () => {
    const result = parseAnswers('7.3: A\n7.2: B, D\n');
    expect(result.problems).toEqual([]);
    expect(result.answers).toEqual([
      { step: 7, question: 3, answers: ['A'] },
      { step: 7, question: 2, answers: ['B', 'D'] },
    ]);
  });

  it('normalises lowercase and unsorted letters', () => {
    const result = parseAnswers('7.2: d, b\n');
    expect(result.problems).toEqual([]);
    expect(result.answers[0]?.answers).toEqual(['B', 'D']);
  });

  it('accepts an optional step heading or explicit step prefix for the question number', () => {
    const text = [
      '# answers',
      '## Step 7',
      '3: A',
      'step-07 4: c',
      'step-8 2: D, B',
      '9.1: b',
    ].join('\n');
    const result = parseAnswers(text);
    expect(result.problems).toEqual([]);
    expect(result.answers).toEqual([
      { step: 7, question: 3, answers: ['A'] },
      { step: 7, question: 4, answers: ['C'] },
      { step: 8, question: 2, answers: ['B', 'D'] },
      { step: 9, question: 1, answers: ['B'] },
    ]);
  });

  it('reports a malformed answer line instead of guessing it, and keeps the valid lines', () => {
    const text = ['7.1: B', '7.3 A', '7.4: E', '7.5: A, B, C', '7.6: A, A', ': A', '7.7: AB'].join('\n');
    const result = parseAnswers(text);
    expect(result.answers).toEqual([{ step: 7, question: 1, answers: ['B'] }]);
    expect(result.problems).toHaveLength(6);
    expect(result.problems.map((p) => p.line)).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it('reports a bare question number when no step heading or prefix is present', () => {
    const result = parseAnswers('3: A\n');
    expect(result.answers).toEqual([]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]?.message).toContain('step');
  });

  it('reports a duplicate answer for the same question and keeps the first', () => {
    const result = parseAnswers('7.1: A\n7.1: B\n');
    expect(result.answers).toEqual([{ step: 7, question: 1, answers: ['A'] }]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]?.message).toContain('duplicate');
  });

  it('ignores comments and HTML comment blocks, so a documented format is never read as an answer', () => {
    const text = [
      '# my answers',
      '<!--',
      '7.3: A',
      '7.2: B, D',
      '-->',
      '7.4: C # inline comment',
      '',
      '<!-- 7.5: A -->',
      '7.6: D',
    ].join('\n');
    const result = parseAnswers(text);
    expect(result.problems).toEqual([]);
    expect(result.answers).toEqual([
      { step: 7, question: 4, answers: ['C'] },
      { step: 7, question: 6, answers: ['D'] },
    ]);
  });

  it('ignores the skeleton banner at the top of a founder-owned file', () => {
    const text = '**TO BE WRITTEN BY THE FOUNDER - the AI must not fill this file**\n\n7.1: B\n';
    const result = parseAnswers(text);
    expect(result.problems).toEqual([]);
    expect(result.answers).toEqual([{ step: 7, question: 1, answers: ['B'] }]);
  });

  it('does not resolve a step/question pair outside steps 1 to 51', () => {
    const result = parseAnswers('54.1: A\n0.1: A\n');
    expect(result.answers).toEqual([]);
    expect(result.problems).toHaveLength(2);
  });
});

describe('parseDiagnosticAnswers', () => {
  it('parses plain renumbered lines 1 to 35 with one or two letters', () => {
    const result = parseDiagnosticAnswers('1: C\n2: b, d\n35: A\n');
    expect(result.problems).toEqual([]);
    expect(result.answers).toEqual([
      { question: 1, answers: ['C'] },
      { question: 2, answers: ['B', 'D'] },
      { question: 35, answers: ['A'] },
    ]);
  });

  it('reports malformed and out-of-range diagnostic answer lines', () => {
    const result = parseDiagnosticAnswers('1: C\n2: B D E\n36: A\nzero: A\n');
    expect(result.answers).toEqual([{ question: 1, answers: ['C'] }]);
    expect(result.problems).toHaveLength(3);
  });
});
