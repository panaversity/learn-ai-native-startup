// Step 44: releases.
// A candidate (a lesson, a skill or a rule version) moves through fixed states
// into an immutable, numbered release. A release is what the worker reads: a
// manifest of lesson, skill and rule versions, for one company or for the
// shared layer. A release is never edited: a change is a new number, so a
// rollback restores exactly what ran before.

import { z } from "zod";

export type ReleaseErrorCode =
  | "illegal-transition"
  | "not-gated"
  | "not-approved"
  | "wrong-scope"
  | "duplicate-item"
  | "bad-number"
  | "failed-gate";

export class ReleaseError extends Error {
  constructor(
    readonly code: ReleaseErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ReleaseError";
  }
}

/** Freeze a value all the way down, so a release handed out cannot be edited in place. */
export function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) freezeDeep(nested);
  }
  return value;
}

// ---------------------------------------------------------------- the scope

/** A release belongs to one company or to the shared layer, never both. */
export const releaseScopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("company"), companyId: z.string().min(1) }).strict(),
  z.object({ kind: z.literal("shared") }).strict(),
]);
export type ReleaseScope = z.infer<typeof releaseScopeSchema>;

export function scopeKey(scope: ReleaseScope): string {
  return scope.kind === "company" ? `company:${scope.companyId}` : "shared";
}

export function sameScope(a: ReleaseScope, b: ReleaseScope): boolean {
  return scopeKey(a) === scopeKey(b);
}

// ----------------------------------------------------------- the candidate

/** The only states a candidate may be in. */
export const candidateStateSchema = z.enum(["proposed", "gated", "approved", "released", "retired"]);
export type CandidateState = z.infer<typeof candidateStateSchema>;

/** The legal moves. A candidate never skips the gate or the approval. */
export const CANDIDATE_TRANSITIONS: Record<CandidateState, readonly CandidateState[]> = {
  proposed: ["gated", "retired"],
  gated: ["approved", "retired"],
  approved: ["released", "retired"],
  released: ["retired"],
  retired: [],
};

export function canMoveCandidate(from: CandidateState, to: CandidateState): boolean {
  return CANDIDATE_TRANSITIONS[from].includes(to);
}

/** What a candidate would add to a release: one lesson, skill or rule version. */
export const candidateItemSchema = z
  .object({
    kind: z.enum(["lesson", "skill", "rule"]),
    id: z.string().min(1),
    version: z.number().int().min(1),
  })
  .strict();
export type CandidateItem = z.infer<typeof candidateItemSchema>;

/** The gate's report on a candidate: which suite ran, whether it passed, where the evidence is. */
export const gateReportSchema = z
  .object({
    suite: z.string().min(1),
    passed: z.boolean(),
    reportRef: z.string().min(1),
  })
  .strict();
export type GateReport = z.infer<typeof gateReportSchema>;

export const candidateSchema = z
  .object({
    id: z.string().min(1),
    scope: releaseScopeSchema,
    item: candidateItemSchema,
    state: candidateStateSchema,
    gate: gateReportSchema.optional(),
    approvedBy: z.string().min(1).optional(),
  })
  .strict()
  .refine((candidate) => candidate.state === "proposed" || candidate.gate?.passed === true, {
    message: "A candidate past proposed carries a passed gate.",
    path: ["gate"],
  })
  .refine((candidate) => (candidate.state !== "approved" && candidate.state !== "released") || Boolean(candidate.approvedBy), {
    message: "An approved candidate names who approved it.",
    path: ["approvedBy"],
  });
export type Candidate = z.infer<typeof candidateSchema>;

/** Move a candidate one legal step. The gate and a person's approval are checked, not assumed. */
export function moveCandidate(candidate: Candidate, to: CandidateState): Candidate {
  const parsed = candidateSchema.parse(candidate);
  if (!canMoveCandidate(parsed.state, to)) {
    throw new ReleaseError("illegal-transition", `A candidate cannot move from ${parsed.state} to ${to}.`);
  }
  if (to === "gated" && parsed.gate?.passed !== true) {
    throw new ReleaseError("not-gated", "A candidate reaches gated only with a passed gate.");
  }
  if (to === "approved" && !parsed.approvedBy) {
    throw new ReleaseError("not-approved", "A person must approve a candidate before approved.");
  }
  if (to === "released") {
    throw new ReleaseError("illegal-transition", "Only a release marks a candidate released.");
  }
  return freezeDeep({ ...parsed, state: to });
}

// ------------------------------------------------------------- the manifest

/** One versioned thing the worker reads. */
export const manifestItemSchema = z
  .object({
    id: z.string().min(1),
    version: z.number().int().min(1),
  })
  .strict();
export type ManifestItem = z.infer<typeof manifestItemSchema>;

/** A manifest's gate passed: a failed suite can never be written into a release. */
export const releaseGateSchema = z
  .object({
    suite: z.string().min(1),
    passed: z.literal(true),
    reportRef: z.string().min(1),
  })
  .strict();

function duplicateIds(items: readonly { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size !== items.length;
}

/**
 * What the worker reads: lessons, skills and rule versions, from which
 * candidates, gated how, approved by whom.
 */
export const releaseManifestSchema = z
  .object({
    lessons: z.array(manifestItemSchema),
    skills: z.array(manifestItemSchema),
    rules: z.array(manifestItemSchema),
    fromCandidates: z.array(z.string().min(1)).min(1),
    gate: releaseGateSchema,
    approvedBy: z.string().min(1),
    approvedAt: z.string().min(1),
  })
  .strict()
  .refine((manifest) => ![manifest.lessons, manifest.skills, manifest.rules].some(duplicateIds), {
    message: "A manifest lists each item once.",
    path: ["lessons"],
  })
  .refine((manifest) => new Set(manifest.fromCandidates).size === manifest.fromCandidates.length, {
    message: "A manifest names each candidate once.",
    path: ["fromCandidates"],
  });
export type ReleaseManifest = z.infer<typeof releaseManifestSchema>;

/**
 * Build a manifest from approved candidates of one scope. Refuses a candidate
 * that is not approved, has no passed gate, or belongs to another company or
 * the shared layer; refuses a failed gate and a duplicate item.
 */
export function buildManifest(input: {
  scope: ReleaseScope;
  candidates: readonly Candidate[];
  gate: GateReport;
  approvedBy: string;
  approvedAt: string;
}): ReleaseManifest {
  const scope = releaseScopeSchema.parse(input.scope);
  const gate = gateReportSchema.parse(input.gate);
  if (!gate.passed) {
    throw new ReleaseError("failed-gate", `The ${gate.suite} gate did not pass: a release is never built from it.`);
  }
  const groups: Record<CandidateItem["kind"], ManifestItem[]> = { lesson: [], skill: [], rule: [] };
  const seen = new Set<string>();
  const fromCandidates: string[] = [];
  for (const raw of input.candidates) {
    const candidate = candidateSchema.parse(raw);
    if (!sameScope(candidate.scope, scope)) {
      throw new ReleaseError("wrong-scope", `Candidate ${candidate.id} belongs to ${scopeKey(candidate.scope)}, not ${scopeKey(scope)}.`);
    }
    if (candidate.state !== "approved") {
      throw new ReleaseError("not-approved", `Candidate ${candidate.id} is ${candidate.state}: only approved candidates enter a release.`);
    }
    if (candidate.gate?.passed !== true) {
      throw new ReleaseError("not-gated", `Candidate ${candidate.id} has no passed gate.`);
    }
    const key = `${candidate.item.kind}:${candidate.item.id}`;
    if (seen.has(key)) throw new ReleaseError("duplicate-item", `Two candidates bring ${key}.`);
    seen.add(key);
    groups[candidate.item.kind].push({ id: candidate.item.id, version: candidate.item.version });
    fromCandidates.push(candidate.id);
  }
  const sorted = (items: ManifestItem[]): ManifestItem[] => [...items].sort((a, b) => a.id.localeCompare(b.id));
  return freezeDeep(
    releaseManifestSchema.parse({
      lessons: sorted(groups.lesson),
      skills: sorted(groups.skill),
      rules: sorted(groups.rule),
      fromCandidates: [...fromCandidates].sort(),
      gate,
      approvedBy: input.approvedBy,
      approvedAt: input.approvedAt,
    }),
  );
}

// --------------------------------------------------------------- the release

/** An immutable, numbered release: a manifest frozen at one moment. */
export const releaseSchema = z
  .object({
    number: z.number().int().min(1),
    scope: releaseScopeSchema,
    manifest: releaseManifestSchema,
    createdAt: z.string().min(1),
    supersedes: z.number().int().min(1).nullable(),
  })
  .strict()
  .refine((release) => release.supersedes === null || release.supersedes < release.number, {
    message: "A release supersedes only an earlier number.",
    path: ["supersedes"],
  });
export type Release = z.infer<typeof releaseSchema>;

export type ReleaseInput = {
  number: number;
  scope: ReleaseScope;
  manifest: ReleaseManifest;
  createdAt: string;
  supersedes?: number | null;
};

export function createRelease(input: ReleaseInput): Release {
  return freezeDeep(releaseSchema.parse({ ...input, supersedes: input.supersedes ?? null }));
}

/**
 * The releases of each scope, in number order. Append only: there is no way to
 * edit or delete a release, so a canary and a rollback always name exact ones.
 */
export class ReleaseSeries {
  private readonly byScope = new Map<string, Release[]>();

  nextNumber(scope: ReleaseScope): number {
    return (this.byScope.get(scopeKey(scope))?.at(-1)?.number ?? 0) + 1;
  }

  /** Add a release that the caller numbered; it must be the next number for its scope. */
  add(release: Release): Release {
    const parsed = freezeDeep(releaseSchema.parse(release));
    const key = scopeKey(parsed.scope);
    const existing = this.byScope.get(key) ?? [];
    const expected = (existing.at(-1)?.number ?? 0) + 1;
    if (parsed.number !== expected) {
      throw new ReleaseError("bad-number", `Release ${parsed.number} would break the numbering of ${key}: the next number is ${expected}.`);
    }
    const expectedSupersedes = expected === 1 ? null : expected - 1;
    if (parsed.supersedes !== expectedSupersedes) {
      throw new ReleaseError("bad-number", `Release ${parsed.number} of ${key} must supersede ${expectedSupersedes ?? "nothing"}.`);
    }
    this.byScope.set(key, [...existing, parsed]);
    return parsed;
  }

  /** Number and add the next release of a scope. */
  publish(input: { scope: ReleaseScope; manifest: ReleaseManifest; createdAt: string }): Release {
    const number = this.nextNumber(input.scope);
    return this.add(
      createRelease({
        ...input,
        number,
        supersedes: number === 1 ? null : number - 1,
      }),
    );
  }

  get(scope: ReleaseScope, number: number): Release | undefined {
    return this.byScope.get(scopeKey(scope))?.find((release) => release.number === number);
  }

  latest(scope: ReleaseScope): Release | undefined {
    return this.byScope.get(scopeKey(scope))?.at(-1);
  }

  /** A copy: a caller cannot change the series through the array. */
  all(scope: ReleaseScope): Release[] {
    return [...(this.byScope.get(scopeKey(scope)) ?? [])];
  }
}
