// Step 43: the evaluation gate.
// A candidate lesson is tested on held-out cases it never saw: cases of the
// same company whose source experience is not in the lesson's evidence. Code
// checks run first, and the judge runs only if they clear the bar; the judge is
// an injected model and must not be the lesson's author. The pass bar is fixed
// when the gate is built, before any candidate is seen, and cannot be changed
// after a run: TO CONFIRM (founder), learning-rules.md sets its numbers.

import { z } from "zod";
import { memoryRecordSchema, type MemoryRecord } from "./types.js";

/** One case from a company's golden set. */
export const goldenCaseSchema = z
  .object({
    id: z.string().min(1),
    companyId: z.string().min(1),
    input: z.string().min(1).max(20_000),
    /** The expected answer, when a code check can compare against it. */
    expected: z.string().min(1).optional(),
    /** The experience this case came from; a case from the lesson's evidence is not held out. */
    fromExperienceId: z.string().min(1).optional(),
  })
  .strict();
export type GoldenCase = z.infer<typeof goldenCaseSchema>;

/** TO CONFIRM (founder): every number here is set in learning-rules.md, in advance. */
export const passBarSchema = z
  .object({
    minHeldOutCases: z.number().int().min(1),
    minCodePassRate: z.number().min(0).max(1),
    minJudgeScore: z.number().min(0).max(1),
  })
  .strict();
export type PassBar = z.infer<typeof passBarSchema>;

export type CodeCheckResult = { passed: boolean; reason: string };

/** A deterministic check: it never asks a model. */
export type CodeCheck = (input: { testCase: GoldenCase; answer: string }) => CodeCheckResult;

/** What the worker would answer if it used this lesson on this case. Injected. */
export interface GateWorker {
  readonly modelId: string;
  run(input: { lesson: MemoryRecord; testCase: GoldenCase }): Promise<string>;
}

export const judgeVerdictSchema = z
  .object({
    score: z.number().min(0).max(1),
    passed: z.boolean(),
    reason: z.string().min(1).max(1000),
  })
  .strict();
export type JudgeVerdict = z.infer<typeof judgeVerdictSchema>;

/** The model-graded check. Its model must differ from the lesson's author. */
export interface GateJudge {
  readonly modelId: string;
  judge(input: { lesson: MemoryRecord; testCase: GoldenCase; answer: string }): Promise<JudgeVerdict>;
}

export type GateDeps = {
  passBar: PassBar;
  worker: GateWorker;
  judge: GateJudge;
  codeCheck: CodeCheck;
  now?: () => string;
};

export type JudgeResult = { caseId: string; score: number; passed: boolean; reason: string };

export type GateResult = {
  passed: boolean;
  reasons: string[];
  heldOutCaseIds: string[];
  /** Same-company cases left out because they came from the lesson's evidence. */
  excludedCaseIds: string[];
  code: {
    checked: number;
    passed: number;
    passRate: number;
    failures: Array<{ caseId: string; reason: string }>;
  };
  judge: {
    called: number;
    averageScore: number;
    passed: number;
    results: JudgeResult[];
  };
  evaluatedAt: string;
};

export class Gate {
  private readonly bar: PassBar;

  constructor(private readonly deps: GateDeps) {
    // A deep copy, frozen: changing the caller's object later changes nothing.
    this.bar = Object.freeze(passBarSchema.parse(deps.passBar));
  }

  /** The bar the gate was built with, read-only. */
  get passBar(): Readonly<PassBar> {
    return this.bar;
  }

  async evaluate(input: { lesson: MemoryRecord; cases: GoldenCase[] }): Promise<GateResult> {
    const lesson = memoryRecordSchema.parse(input.lesson);
    if (lesson.status !== "candidate") throw new Error("the gate tests candidate lessons only");
    if (this.deps.judge.modelId === lesson.authorModelId) {
      // Checked before any work: the author never grades its own lesson.
      throw new Error("the judge must not be the lesson's author");
    }

    const cases = input.cases.map((testCase) => goldenCaseSchema.parse(testCase));
    const evidence = new Set(lesson.evidence.map((ref) => ref.id));
    // Company first: another company's cases are never read, let alone scored.
    const own = cases.filter((testCase) => testCase.companyId === lesson.companyId);
    const heldOut = own.filter((testCase) => !testCase.fromExperienceId || !evidence.has(testCase.fromExperienceId));
    const excluded = own.filter((testCase) => testCase.fromExperienceId && evidence.has(testCase.fromExperienceId));
    const evaluatedAt = (this.deps.now ?? (() => new Date().toISOString()))();

    const common = {
      heldOutCaseIds: heldOut.map((testCase) => testCase.id),
      excludedCaseIds: excluded.map((testCase) => testCase.id),
      evaluatedAt,
    };

    if (heldOut.length < this.bar.minHeldOutCases) {
      return {
        ...common,
        passed: false,
        reasons: [
          `held-out cases: ${heldOut.length}; the pass bar asks for at least ${this.bar.minHeldOutCases} before a candidate is judged`,
        ],
        code: { checked: 0, passed: 0, passRate: 0, failures: [] },
        judge: { called: 0, averageScore: 0, passed: 0, results: [] },
      };
    }

    // Phase 1: code checks on every held-out case.
    const answers: Array<{ testCase: GoldenCase; answer: string; check: CodeCheckResult }> = [];
    for (const testCase of heldOut) {
      const answer = await this.deps.worker.run({ lesson, testCase });
      answers.push({ testCase, answer, check: this.deps.codeCheck({ testCase, answer }) });
    }
    const codePassed = answers.filter((row) => row.check.passed).length;
    const codePassRate = codePassed / answers.length;
    const code = {
      checked: answers.length,
      passed: codePassed,
      passRate: codePassRate,
      failures: answers.filter((row) => !row.check.passed).map((row) => ({ caseId: row.testCase.id, reason: row.check.reason })),
    };

    if (codePassRate < this.bar.minCodePassRate) {
      // The judge never runs when the code bar fails.
      return {
        ...common,
        passed: false,
        reasons: [
          `code checks: ${codePassed} of ${answers.length} passed (${codePassRate}); the pass bar asks for ${this.bar.minCodePassRate}; the judge was not called`,
        ],
        code,
        judge: { called: 0, averageScore: 0, passed: 0, results: [] },
      };
    }

    // Phase 2: the judge sees only the answers the code checks passed.
    const results: JudgeResult[] = [];
    for (const row of answers.filter((entry) => entry.check.passed)) {
      const verdict = judgeVerdictSchema.parse(
        await this.deps.judge.judge({ lesson, testCase: row.testCase, answer: row.answer }),
      );
      results.push({ caseId: row.testCase.id, ...verdict });
    }
    const averageScore = results.length === 0 ? 0 : results.reduce((sum, row) => sum + row.score, 0) / results.length;
    const judge = {
      called: results.length,
      averageScore,
      passed: results.filter((row) => row.passed).length,
      results,
    };

    const reasons: string[] = [];
    if (results.length === 0) reasons.push("the judge scored no case");
    if (averageScore < this.bar.minJudgeScore) {
      reasons.push(`judge score: ${averageScore}; the pass bar asks for ${this.bar.minJudgeScore}`);
    }
    return {
      ...common,
      passed: reasons.length === 0,
      reasons: reasons.length === 0 ? ["code checks and the judge both cleared the pass bar"] : reasons,
      code,
      judge,
    };
  }
}
