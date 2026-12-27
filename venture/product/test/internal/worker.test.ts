// Step 46: the internal worker's role contract and escalation, with recorded model
// answers (no key). A case inside the contract runs; one outside it goes to the
// named role with the reason recorded; no target refuses; no case carries a company.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import {
  defineInternalWorker,
  describeWorker,
  dispatch,
  dispatchNext,
  enqueueCase,
  memoryEscalationStore,
  memoryInternalQueue,
  recordedModel,
  type InternalWorker,
} from "../../src/internal/worker.js";

const NOW = new Date("2026-12-21T09:00:00Z");
const now = () => NOW;
const callerA: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
const callerB: Caller = { userId: "user-b", companyId: "company-b", role: "owner" };

// A made-up contract for the tests; the founder writes the real ones.
const triage = defineInternalWorker({
  id: "test-triage",
  name: "Test triage worker",
  job: "Answer a question from the docs, or route it to a person.",
  mayDoAlone: ["answer-from-docs"],
  mustEscalate: ["over-limit", "personal-data", "unclear"],
  escalation: { steps: [{ role: "support lead", channel: "approval-link", respondWithinMinutes: 60 }] },
});

function setup(answers: Record<string, unknown>) {
  const escalations = memoryEscalationStore();
  return { deps: { model: recordedModel(answers), escalations, now }, escalations };
}

const caseOf = (caseId: string) => ({ caseId, subject: "A customer question", text: "The customer asks about their books." });

describe("the internal worker's role contract", () => {
  it("runs a case inside the contract", async () => {
    const { deps, escalations } = setup({ "case-1": { action: "answer-from-docs", reasonCode: "routine", why: "The docs answer it." } });
    const outcome = await dispatch(callerA, triage, caseOf("case-1"), deps);
    expect(outcome.kind).toBe("done");
    expect(outcome.companyId).toBe("company-a");
    expect(await escalations.forCompany("company-a")).toEqual([]);
    expect(describeWorker(triage)).toContain("support lead by approval-link within 60 min");
  });

  it("escalates a case outside the contract to the named role and records why", async () => {
    const { deps, escalations } = setup({
      "case-2": { action: "answer-from-docs", reasonCode: "over-limit", why: "The refund is above the limit." },
    });
    const outcome = await dispatch(callerA, triage, caseOf("case-2"), deps);
    expect(outcome.kind).toBe("escalated");
    const [escalation] = await escalations.forCompany("company-a");
    expect(escalation?.to.role).toBe("support lead");
    expect(escalation?.to.channel).toBe("approval-link");
    expect(escalation?.to.respondWithinMinutes).toBe(60);
    expect(escalation?.dueAt).toBe("2026-12-21T10:00:00.000Z");
    expect(escalation?.reasonCode).toBe("over-limit");
    expect(escalation?.why).toContain("above the limit");
    expect(escalation?.caseId).toBe("case-2");
  });

  it("escalates an action outside the contract even when the reason looks routine", async () => {
    const { deps, escalations } = setup({ "case-3": { action: "issue-refund", reasonCode: "routine", why: "It seems small." } });
    const outcome = await dispatch(callerA, triage, caseOf("case-3"), deps);
    expect(outcome.kind).toBe("escalated");
    const [escalation] = await escalations.forCompany("company-a");
    expect(escalation?.reasonCode).toBe("out-of-scope");
  });

  it("treats an unreadable answer (even one carrying a company id) as an escalation, never as a run", async () => {
    const { deps, escalations } = setup({
      "case-4": { action: "answer-from-docs", reasonCode: "routine", why: "ok", companyId: "company-b" },
    });
    const outcome = await dispatch(callerA, triage, caseOf("case-4"), deps);
    expect(outcome.kind).toBe("escalated");
    const [escalation] = await escalations.forCompany("company-a");
    expect(escalation?.reasonCode).toBe("model-unreadable");
  });

  it("refuses, and records nothing as done, when the worker has no escalation target", async () => {
    const noPath: InternalWorker = { ...triage, escalation: null };
    expect(() => defineInternalWorker({ ...triage, escalation: null })).toThrow(/no escalation path/);

    const { deps, escalations } = setup({ "case-5": { action: "issue-refund", reasonCode: "over-limit", why: "Above the limit." } });
    const queue = memoryInternalQueue();
    await enqueueCase(callerA, noPath, caseOf("case-5"), queue, now);
    await expect(dispatchNext(callerA, noPath, queue, deps)).rejects.toMatchObject({ code: "no-escalation-target" });
    expect(await escalations.forCompany("company-a")).toEqual([]);
    expect((await queue.rows("company-a"))[0]?.state).toBe("queued");
  });
});

describe("the internal tenant", () => {
  it("takes no company id from the case", async () => {
    const { deps, escalations } = setup({}); // no recorded answer: the model is never asked
    await expect(
      dispatch(callerA, triage, { ...caseOf("case-6"), companyId: "company-b" }, deps),
    ).rejects.toMatchObject({ code: "company-in-input" });
    expect(await escalations.forCompany("company-b")).toEqual([]);
  });

  it("comes from the caller, and one company's queue is never another's", async () => {
    const { deps, escalations } = setup({
      "case-a": { action: "answer-from-docs", reasonCode: "routine", why: "Fine." },
      "case-b": { action: "answer-from-docs", reasonCode: "routine", why: "Fine." },
    });
    const queue = memoryInternalQueue();
    await enqueueCase(callerA, triage, caseOf("case-a"), queue, now);
    await enqueueCase(callerB, triage, caseOf("case-b"), queue, now);

    const outcome = await dispatchNext(callerA, triage, queue, deps);
    expect(outcome?.companyId).toBe("company-a");
    expect((await queue.rows("company-a"))[0]?.state).toBe("done");
    expect((await queue.rows("company-b"))[0]?.state).toBe("queued");
    expect(await escalations.forCompany("company-b")).toEqual([]);

    await dispatchNext(callerB, triage, queue, deps);
    expect((await queue.rows("company-b"))[0]?.state).toBe("done");
  });
});
