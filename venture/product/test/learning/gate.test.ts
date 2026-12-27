// Step 43: the gate - held-out cases only, code first, a judge that is not the
// author, and a pass bar fixed in advance. The models are fakes and every
// number here is made up for the test.
import { describe, expect, it } from "vitest";
import {
  Gate,
  type GateJudge,
  type GateWorker,
  type GoldenCase,
} from "../../src/learning/gate.js";
import { candidate, goldenCase, memory } from "./helpers.js";

// Made-up pass bar for the test only; learning-rules.md sets the real one.
const bar = { minHeldOutCases: 2, minCodePassRate: 0.5, minJudgeScore: 0.7 };

const lesson = candidate({
  id: "lesson-1",
  companyId: "company-a",
  authorModelId: "dream-model-1",
  evidence: [{ kind: "experience", id: "exp-1" }],
});

const cases: GoldenCase[] = [
  goldenCase({ id: "case-learned", companyId: "company-a", fromExperienceId: "exp-1" }),
  goldenCase({ id: "case-held-1", companyId: "company-a", fromExperienceId: "exp-2" }),
  goldenCase({ id: "case-held-2", companyId: "company-a", fromExperienceId: "exp-3" }),
  // Another company's case, even one naming the lesson's evidence, is never read.
  goldenCase({ id: "case-b", companyId: "company-b", fromExperienceId: "exp-1" }),
];

function makeWorker(answer: (caseId: string) => string) {
  const calls: string[] = [];
  const worker: GateWorker = {
    modelId: "worker-model-1",
    async run({ testCase }) {
      calls.push(testCase.id);
      return answer(testCase.id);
    },
  };
  return { worker, calls };
}

function makeJudge(scoreFor: (caseId: string) => number, modelId = "judge-model-1") {
  const calls: string[] = [];
  const judge: GateJudge = {
    modelId,
    async judge({ testCase }) {
      calls.push(testCase.id);
      const score = scoreFor(testCase.id);
      return { score, passed: score >= 0.5, reason: "made-up verdict" };
    },
  };
  return { judge, calls };
}

const codeCheck = ({ answer }: { answer: string }) => ({
  passed: answer.startsWith("good"),
  reason: answer.startsWith("good") ? "made-up code check passed" : "made-up code check failed",
});

describe("Gate", () => {
  it("tests held-out cases only: the lesson's own experience and other companies are left out", async () => {
    const { worker, calls } = makeWorker((id) => `good ${id}`);
    const { judge } = makeJudge(() => 1);
    const gate = new Gate({ passBar: bar, worker, judge, codeCheck });
    const result = await gate.evaluate({ lesson, cases });
    expect(result.heldOutCaseIds).toEqual(["case-held-1", "case-held-2"]);
    expect(result.excludedCaseIds).toEqual(["case-learned"]);
    expect(calls).toEqual(["case-held-1", "case-held-2"]);
    expect(result.passed).toBe(true);
  });

  it("refuses a judge that is the lesson's author, before any work", async () => {
    const { worker, calls } = makeWorker((id) => `good ${id}`);
    const { judge } = makeJudge(() => 1, "dream-model-1");
    const gate = new Gate({ passBar: bar, worker, judge, codeCheck });
    await expect(gate.evaluate({ lesson, cases })).rejects.toThrow(/must not be the lesson's author/);
    expect(calls).toEqual([]);
  });

  it("runs code checks first: a case that fails them never reaches the judge", async () => {
    const { worker } = makeWorker((id) => (id === "case-held-1" ? "good" : "bad"));
    const { judge, calls } = makeJudge(() => 1);
    const gate = new Gate({ passBar: bar, worker, judge, codeCheck });
    const result = await gate.evaluate({ lesson, cases });
    expect(result.code.passRate).toBe(0.5);
    expect(calls).toEqual(["case-held-1"]);
    expect(result.judge.called).toBe(1);
  });

  it("does not call the judge at all when the code bar fails", async () => {
    const { worker } = makeWorker((id) => (id === "case-held-1" ? "good" : "bad"));
    const { judge, calls } = makeJudge(() => 1);
    const gate = new Gate({ passBar: { ...bar, minCodePassRate: 0.75 }, worker, judge, codeCheck });
    const result = await gate.evaluate({ lesson, cases });
    expect(result.passed).toBe(false);
    expect(result.judge.called).toBe(0);
    expect(calls).toEqual([]);
  });

  it("uses the pass bar it was built with, set in advance and frozen", async () => {
    const mutable = { ...bar };
    const { worker } = makeWorker((id) => `good ${id}`);
    const { judge } = makeJudge(() => 1);
    const gate = new Gate({ passBar: mutable, worker, judge, codeCheck });
    mutable.minJudgeScore = 0;
    expect(gate.passBar.minJudgeScore).toBe(0.7);
    expect(Object.isFrozen(gate.passBar)).toBe(true);
  });

  it("fails a candidate the judge scores below the bar", async () => {
    const { worker } = makeWorker((id) => `good ${id}`);
    const { judge } = makeJudge(() => 0.4);
    const gate = new Gate({ passBar: bar, worker, judge, codeCheck });
    const result = await gate.evaluate({ lesson, cases });
    expect(result.passed).toBe(false);
    expect(result.reasons[0]).toMatch(/judge score/);
  });

  it("fails before any model call when too few held-out cases remain", async () => {
    const { worker, calls } = makeWorker((id) => `good ${id}`);
    const { judge, calls: judgeCalls } = makeJudge(() => 1);
    const gate = new Gate({ passBar: bar, worker, judge, codeCheck });
    const result = await gate.evaluate({ lesson, cases: [cases[0]!, cases[3]!] });
    expect(result.passed).toBe(false);
    expect(result.reasons[0]).toMatch(/held-out cases/);
    expect(calls).toEqual([]);
    expect(judgeCalls).toEqual([]);
  });

  it("tests candidates only, never an approved lesson", async () => {
    const { worker } = makeWorker((id) => `good ${id}`);
    const { judge } = makeJudge(() => 1);
    const gate = new Gate({ passBar: bar, worker, judge, codeCheck });
    await expect(gate.evaluate({ lesson: memory({ status: "approved" }), cases })).rejects.toThrow(/candidate lessons only/);
  });
});
