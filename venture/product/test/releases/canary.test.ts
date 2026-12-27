// Step 44: the canary and the rollback.
// About one assignment in ten goes to the canary, only within its company;
// a drop in verified autonomy (or a rise in cost) rolls back automatically;
// a manual rollback is one call.

import { describe, expect, it } from "vitest";
import {
  CanaryError,
  DEFAULT_CANARY_POLICY,
  applyRollback,
  chooseRelease,
  compareCanary,
  decideRollback,
  inCanary,
  newRollout,
  promote,
  rollbackOneStep,
  startCanary,
  type CanarySample,
} from "../../src/releases/canary.js";
import { ReleaseSeries, buildManifest, type Candidate, type ReleaseScope } from "../../src/releases/types.js";

const companyA: ReleaseScope = { kind: "company", companyId: "company-a" };
const companyB: ReleaseScope = { kind: "company", companyId: "company-b" };
const shared: ReleaseScope = { kind: "shared" };

function candidateIn(scope: ReleaseScope, id = "cand-1"): Candidate {
  return {
    id,
    scope,
    item: { kind: "lesson", id: "lesson-close", version: 1 },
    state: "approved",
    gate: { suite: "step-31-canary-suite", passed: true, reportRef: "evidence/gate.json" },
    approvedBy: "founder",
  };
}

function seriesWith(scope: ReleaseScope, count: number): ReleaseSeries {
  const series = new ReleaseSeries();
  for (let i = 0; i < count; i += 1) {
    series.publish({
      scope,
      manifest: buildManifest({
        scope,
        candidates: [candidateIn(scope, `cand-${i}`)],
        gate: { suite: "step-31-canary-suite", passed: true, reportRef: "evidence/gate.json" },
        approvedBy: "founder",
        approvedAt: "2026-12-21T10:00:00Z",
      }),
      createdAt: `2026-12-21T10:0${i}:00Z`,
    });
  }
  return series;
}

const current: CanarySample = { assignments: 1000, autonomous: 900, costMinor: 100_000n, currency: "PKR" };
const worseAutonomy: CanarySample = { assignments: 100, autonomous: 80, costMinor: 10_000n, currency: "PKR" };
const sameButPricey: CanarySample = { assignments: 100, autonomous: 90, costMinor: 20_000n, currency: "PKR" };
const sameAndCheap: CanarySample = { assignments: 100, autonomous: 90, costMinor: 5_000n, currency: "PKR" };

describe("deterministic canary assignment", () => {
  it("sends about one assignment in ten to the canary, and the same one always the same way", () => {
    const ids = Array.from({ length: 10_000 }, (_, i) => ({ id: `assignment-${i}`, companyId: "company-a" }));
    const canary = ids.filter((assignment) => inCanary(assignment, 10)).length;
    expect(canary).toBeGreaterThan(800);
    expect(canary).toBeLessThan(1200);
    expect(inCanary(ids[0]!)).toBe(inCanary(ids[0]!));
    expect(inCanary(ids[0]!, 100)).toBe(true);
    expect(() => inCanary(ids[0]!, 0)).toThrow();
  });

  it("never serves one company's assignment from another company's rollout", () => {
    const series = seriesWith(companyA, 2);
    const rollout = startCanary(newRollout(companyA, 1), series.get(companyA, 2)!);
    expect(() => chooseRelease({ id: "a-1", companyId: "company-b" }, rollout)).toThrow(CanaryError);
    expect([1, 2]).toContain(chooseRelease({ id: "a-1", companyId: "company-a" }, rollout).release);
  });

  it("refuses to start a canary with another scope's release", () => {
    const a = seriesWith(companyA, 2);
    const b = seriesWith(companyB, 1);
    expect(() => startCanary(newRollout(companyA, 1), b.get(companyB, 1)!)).toThrow(/company-b/);
    expect(() => startCanary(newRollout(companyA, 1), a.get(companyA, 1)!)).toThrow(/already current/);
  });

  it("lets a shared rollout serve every company", () => {
    const series = seriesWith(shared, 2);
    const rollout = startCanary(newRollout(shared, 1), series.get(shared, 2)!);
    expect(() => chooseRelease({ id: "b-1", companyId: "company-b" }, rollout)).not.toThrow();
    expect(() => chooseRelease({ id: "a-1", companyId: "company-a" }, rollout)).not.toThrow();
  });
});

describe("the comparison", () => {
  it("marks a lower verified autonomy rate as worse", () => {
    const comparison = compareCanary({ canaryRelease: 2, currentRelease: 1, canary: worseAutonomy, current });
    expect(comparison.autonomy.worse).toBe(true);
    expect(comparison.autonomy.equal).toBe(false);
    expect(comparison.enoughEvidence).toBe(true);
  });

  it("compares exactly, not by a rounded percentage", () => {
    // 50% versus 50.0005%: both round to 50.00%, but the canary is worse.
    const comparison = compareCanary({
      canaryRelease: 2,
      currentRelease: 1,
      canary: { assignments: 200_000, autonomous: 100_000, costMinor: 0n, currency: "PKR" },
      current: { assignments: 200_000, autonomous: 100_001, costMinor: 0n, currency: "PKR" },
      policy: { ...DEFAULT_CANARY_POLICY, minAssignments: 200_000 },
    });
    expect(comparison.autonomy.worse).toBe(true);
  });

  it("sees equal rates as equal, whatever the counts", () => {
    const comparison = compareCanary({
      canaryRelease: 2,
      currentRelease: 1,
      canary: { assignments: 3, autonomous: 1, costMinor: 30n, currency: "PKR" },
      current: { assignments: 6, autonomous: 2, costMinor: 60n, currency: "PKR" },
      policy: { ...DEFAULT_CANARY_POLICY, minAssignments: 3 },
    });
    expect(comparison.autonomy.equal).toBe(true);
    expect(comparison.autonomy.worse).toBe(false);
    expect(comparison.cost.equal).toBe(true);
  });

  it("compares cost per assignment in exact minor units", () => {
    const comparison = compareCanary({ canaryRelease: 2, currentRelease: 1, canary: sameButPricey, current });
    expect(comparison.cost.worse).toBe(true);
    expect(comparison.autonomy.worse).toBe(false);
  });

  it("refuses to compare two currencies", () => {
    expect(() =>
      compareCanary({
        canaryRelease: 2,
        currentRelease: 1,
        canary: { ...sameAndCheap, currency: "USD" },
        current,
      }),
    ).toThrow(/Cannot compare/);
  });
});

describe("the rollback", () => {
  it("rolls back automatically on a drop", () => {
    const comparison = compareCanary({ canaryRelease: 2, currentRelease: 1, canary: worseAutonomy, current });
    const decision = decideRollback(comparison);
    expect(decision.rollback).toBe(true);
    expect(decision.restoreTo).toBe(1);
    expect(decision.reasons.join(" ")).toContain("autonomy");
  });

  it("rolls back on a cost rise only when the policy says so", () => {
    const comparison = compareCanary({ canaryRelease: 2, currentRelease: 1, canary: sameButPricey, current });
    expect(decideRollback(comparison).rollback).toBe(true);
    expect(decideRollback(comparison, { ...DEFAULT_CANARY_POLICY, rollbackOnCostIncrease: false }).rollback).toBe(false);
  });

  it("does not decide on too little work", () => {
    const comparison = compareCanary({
      canaryRelease: 2,
      currentRelease: 1,
      canary: { assignments: 5, autonomous: 0, costMinor: 0n, currency: "PKR" },
      current,
    });
    expect(comparison.enoughEvidence).toBe(false);
    expect(decideRollback(comparison).rollback).toBe(false);
  });

  it("abandons a running canary in one step, automatically or by hand", () => {
    const series = seriesWith(companyA, 2);
    const running = startCanary(newRollout(companyA, 1), series.get(companyA, 2)!);

    const applied = applyRollback(running, decideRollback(compareCanary({ canaryRelease: 2, currentRelease: 1, canary: worseAutonomy, current })));
    expect(applied).toMatchObject({ current: 1, canary: null, history: [] });

    const manual = rollbackOneStep(running);
    expect(manual).toMatchObject({ current: 1, canary: null });
  });

  it("never promotes a canary the comparison says is worse", () => {
    const series = seriesWith(companyA, 2);
    const running = startCanary(newRollout(companyA, 1), series.get(companyA, 2)!);
    const bad = decideRollback(compareCanary({ canaryRelease: 2, currentRelease: 1, canary: worseAutonomy, current }));
    expect(() => promote(running, bad)).toThrow(CanaryError);

    const good = decideRollback(compareCanary({ canaryRelease: 2, currentRelease: 1, canary: sameAndCheap, current }));
    expect(good.rollback).toBe(false);
    const promoted = promote(running, good);
    expect(promoted).toMatchObject({ current: 2, canary: null, history: [1] });

    // After promotion, one step restores the release that ran before.
    expect(rollbackOneStep(promoted)).toMatchObject({ current: 1, canary: null, history: [] });
  });

  it("says there is nothing to roll back when there isn't", () => {
    expect(() => rollbackOneStep(newRollout(companyA, 1))).toThrow(/no earlier release/);
  });
});
