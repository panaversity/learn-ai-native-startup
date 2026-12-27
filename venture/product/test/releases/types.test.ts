// Step 44: candidates, manifests and immutable numbered releases.
// A release is never edited in place, a failed gate never becomes a release,
// and each company (and the shared layer) has its own number line.

import { describe, expect, it } from "vitest";
import {
  CANDIDATE_TRANSITIONS,
  ReleaseError,
  ReleaseSeries,
  buildManifest,
  candidateSchema,
  createRelease,
  moveCandidate,
  releaseManifestSchema,
  releaseSchema,
  releaseScopeSchema,
  type Candidate,
  type ReleaseScope,
} from "../../src/releases/types.js";

const companyA: ReleaseScope = { kind: "company", companyId: "company-a" };
const companyB: ReleaseScope = { kind: "company", companyId: "company-b" };
const shared: ReleaseScope = { kind: "shared" };

const passedGate = { suite: "step-31-canary-suite", passed: true, reportRef: "evidence/gate-1.json" };
const failedGate = { ...passedGate, passed: false };

function candidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    id: "cand-1",
    scope: companyA,
    item: { kind: "lesson", id: "lesson-close", version: 1 },
    state: "approved",
    gate: passedGate,
    approvedBy: "founder",
    ...overrides,
  };
}

function manifest(scope: ReleaseScope = companyA, candidates: Candidate[] = [candidate({ scope })]) {
  return buildManifest({
    scope,
    candidates,
    gate: passedGate,
    approvedBy: "founder",
    approvedAt: "2026-12-21T10:00:00Z",
  });
}

describe("candidate states", () => {
  it("moves only through the legal states, never around the gate or the approval", () => {
    const proposed = candidate({ state: "proposed", gate: undefined, approvedBy: undefined });
    expect(() => moveCandidate(proposed, "approved")).toThrow(ReleaseError);

    expect(() => moveCandidate(proposed, "gated")).toThrow(/passed gate/);
    const gated = moveCandidate({ ...proposed, gate: passedGate }, "gated");
    expect(gated.state).toBe("gated");

    expect(() => moveCandidate({ ...gated, approvedBy: undefined }, "approved")).toThrow(/approve/);
    const approved = moveCandidate({ ...gated, approvedBy: "founder" }, "approved");
    expect(approved.state).toBe("approved");

    // A release marks it released, not a hand move.
    expect(() => moveCandidate(approved, "released")).toThrow(/release/);
    expect(CANDIDATE_TRANSITIONS.retired).toEqual([]);
  });

  it("refuses a failed gate on the way to gated", () => {
    const proposed = candidate({ state: "proposed", gate: failedGate, approvedBy: undefined });
    expect(() => moveCandidate(proposed, "gated")).toThrow(/passed gate/);
  });

  it("keeps the scope strict: a shared scope has no company id, a company scope has one", () => {
    expect(() => releaseScopeSchema.parse({ kind: "shared", companyId: "company-a" })).toThrow();
    expect(() => releaseScopeSchema.parse({ kind: "company" })).toThrow();
    expect(() => candidateSchema.parse({ ...candidate(), extra: true })).toThrow();
  });
});

describe("the manifest", () => {
  it("groups lessons, skills and rules from approved candidates, sorted", () => {
    const built = manifest(companyA, [
      candidate({ id: "cand-b", item: { kind: "skill", id: "month-close", version: 3 } }),
      candidate({ id: "cand-a", item: { kind: "lesson", id: "bank-feed", version: 2 } }),
      candidate({ id: "cand-c", item: { kind: "rule", id: "vat-rate", version: 5 } }),
    ]);
    expect(built.lessons).toEqual([{ id: "bank-feed", version: 2 }]);
    expect(built.skills).toEqual([{ id: "month-close", version: 3 }]);
    expect(built.rules).toEqual([{ id: "vat-rate", version: 5 }]);
    expect(built.fromCandidates).toEqual(["cand-a", "cand-b", "cand-c"]);
    expect(built.gate.passed).toBe(true);
  });

  it("never builds a release from a failed gate", () => {
    expect(() => manifest(companyA)).not.toThrow();
    expect(() =>
      buildManifest({
        scope: companyA,
        candidates: [candidate()],
        gate: failedGate,
        approvedBy: "founder",
        approvedAt: "2026-12-21T10:00:00Z",
      }),
    ).toThrow(ReleaseError);

    expect(() =>
      releaseManifestSchema.parse({
        ...manifest(),
        gate: { ...passedGate, passed: false },
      }),
    ).toThrow();
  });

  it("refuses a candidate that is not approved, or belongs to another scope", () => {
    expect(() => manifest(companyA, [candidate({ state: "gated" })])).toThrow(/approved/);
    expect(() => manifest(companyA, [candidate({ scope: companyB })])).toThrow(/company-b/);
    expect(() => manifest(shared, [candidate()])).toThrow(/company-a/);
  });

  it("refuses two candidates bringing the same item", () => {
    expect(() =>
      manifest(companyA, [
        candidate({ id: "cand-1" }),
        candidate({ id: "cand-2", item: { kind: "lesson", id: "lesson-close", version: 2 } }),
      ]),
    ).toThrow(/lesson:lesson-close/);
  });
});

describe("immutable numbered releases", () => {
  it("is frozen once created, all the way down", () => {
    const series = new ReleaseSeries();
    const release = series.publish({ scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:00:00Z" });

    expect(Object.isFrozen(release)).toBe(true);
    expect(Object.isFrozen(release.manifest)).toBe(true);
    expect(Object.isFrozen(release.manifest.lessons)).toBe(true);
    expect(Object.isFrozen(release.manifest.lessons[0])).toBe(true);

    expect(() => {
      release.number = 99;
    }).toThrow(TypeError);
    expect(() => {
      release.manifest.lessons[0]!.version = 99;
    }).toThrow(TypeError);
    expect(series.get(companyA, 1)!.manifest.lessons[0]!.version).toBe(1);
  });

  it("numbers each company and the shared layer on its own line, and never renumbers", () => {
    const series = new ReleaseSeries();
    const a1 = series.publish({ scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:00:00Z" });
    const b1 = series.publish({ scope: companyB, manifest: manifest(companyB), createdAt: "2026-12-21T10:01:00Z" });
    const s1 = series.publish({ scope: shared, manifest: manifest(shared), createdAt: "2026-12-21T10:02:00Z" });
    const a2 = series.publish({ scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:03:00Z" });

    expect([a1.number, a2.number, b1.number, s1.number]).toEqual([1, 2, 1, 1]);
    expect(a2.supersedes).toBe(1);
    expect(b1.supersedes).toBeNull();
    expect(series.latest(companyA)!.number).toBe(2);
    expect(series.all(companyB).map((release) => release.number)).toEqual([1]);

    // A copy, not the series' own array.
    const all = series.all(companyA);
    all.pop();
    expect(series.all(companyA)).toHaveLength(2);
  });

  it("refuses a number out of order or a wrong supersede", () => {
    const series = new ReleaseSeries();
    series.publish({ scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:00:00Z" });

    expect(() =>
      series.add(createRelease({ number: 5, scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:10:00Z" })),
    ).toThrow(ReleaseError);
    expect(() =>
      series.add(
        createRelease({ number: 2, scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:10:00Z", supersedes: null }),
      ),
    ).toThrow(ReleaseError);
  });

  it("keeps the release schema strict about what it carries", () => {
    const release = new ReleaseSeries().publish({ scope: companyA, manifest: manifest(), createdAt: "2026-12-21T10:00:00Z" });
    expect(() => releaseSchema.parse({ ...release, extra: true })).toThrow();
    expect(() => releaseSchema.parse({ ...release, supersedes: 2 })).toThrow();
  });
});
