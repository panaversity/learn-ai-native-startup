// Step 44: the canary and the rollback.
// A new release runs on a small share of a company's assignments while the
// current release serves the rest. The canary's verified autonomy rate and
// cost per assignment are compared with the current release's, exactly
// (integer arithmetic; money in minor units), and a drop rolls back in one
// step. The share is the founder's call: ten percent is only the start.

import { z } from "zod";
import { formatMoney } from "../core/money.js";
import { freezeDeep, releaseSchema, releaseScopeSchema, sameScope, scopeKey, type Release, type ReleaseScope } from "./types.js";

export type CanaryErrorCode =
  | "wrong-scope"
  | "already-canary"
  | "already-current"
  | "no-canary"
  | "not-promoted"
  | "nothing-to-roll-back"
  | "currency-mismatch";

export class CanaryError extends Error {
  constructor(
    readonly code: CanaryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CanaryError";
  }
}

/**
 * The academy's starting point, not a rule: TO CONFIRM (founder) - the canary
 * share is the founder's decision, recorded in the decision log with why.
 */
export const DEFAULT_CANARY_SHARE_PERCENT = 10;

export const sharePercentSchema = z.number().int().min(1).max(100);

/**
 * What decides a rollback. Every field is the founder's call; these are the
 * academy's starting values, not a rail. TO CONFIRM (founder).
 */
export const canaryPolicySchema = z
  .object({
    sharePercent: sharePercentSchema,
    /** Enough assignments on both sides before an automatic decision. */
    minAssignments: z.number().int().min(1),
    /** How far autonomy may dip, in basis points, before it counts as worse. */
    autonomyToleranceBps: z.number().int().min(0).max(10_000),
    /** Whether a higher cost per assignment also rolls back. */
    rollbackOnCostIncrease: z.boolean(),
  })
  .strict();
export type CanaryPolicy = z.infer<typeof canaryPolicySchema>;

export const DEFAULT_CANARY_POLICY: CanaryPolicy = freezeDeep({
  sharePercent: DEFAULT_CANARY_SHARE_PERCENT,
  minAssignments: 30,
  autonomyToleranceBps: 0,
  rollbackOnCostIncrease: true,
});

// ------------------------------------------------------------ the assignment

export const assignmentSchema = z
  .object({
    id: z.string().min(1),
    companyId: z.string().min(1),
  })
  .strict();
export type Assignment = z.infer<typeof assignmentSchema>;

/** FNV-1a, 32-bit: the same answer on every machine and every run. */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** A stable bucket from 0 to 99, keyed by company and assignment. */
export function canaryBucket(assignment: Assignment): number {
  const parsed = assignmentSchema.parse(assignment);
  return fnv1a(`${parsed.companyId}\u0000${parsed.id}`) % 100;
}

/** About one in ten with the default share. The same assignment always gets the same answer. */
export function inCanary(assignment: Assignment, sharePercent: number = DEFAULT_CANARY_SHARE_PERCENT): boolean {
  const share = sharePercentSchema.parse(sharePercent);
  return canaryBucket(assignment) < share;
}

// --------------------------------------------------------------- the rollout

/**
 * Which release serves a scope. `current` serves most assignments; `canary`
 * serves the canary share while it runs; `history` is the previous currents,
 * newest last, so a rollback is one step.
 */
export const rolloutStateSchema = z
  .object({
    scope: releaseScopeSchema,
    current: z.number().int().min(1),
    canary: z.number().int().min(1).nullable(),
    history: z.array(z.number().int().min(1)),
  })
  .strict();
export type RolloutState = z.infer<typeof rolloutStateSchema>;

export function newRollout(scope: ReleaseScope, current: number): RolloutState {
  return freezeDeep(rolloutStateSchema.parse({ scope, current, canary: null, history: [] }));
}

/** Start one canary. Its release must belong to the same scope: never another company's. */
export function startCanary(state: RolloutState, release: Release): RolloutState {
  const parsed = rolloutStateSchema.parse(state);
  const next = releaseSchema.parse(release);
  if (!sameScope(parsed.scope, next.scope)) {
    throw new CanaryError("wrong-scope", `${scopeKey(next.scope)}'s release never runs in ${scopeKey(parsed.scope)}.`);
  }
  if (parsed.canary !== null) throw new CanaryError("already-canary", `Release ${parsed.canary} is already the canary.`);
  if (next.number === parsed.current) throw new CanaryError("already-current", `Release ${next.number} is already current.`);
  return freezeDeep({ ...parsed, canary: next.number });
}

export type AssignmentChoice = { release: number; canary: boolean; bucket: number };

/**
 * Which release serves one assignment. A company-scoped rollout refuses
 * another company's assignment outright; a shared rollout serves any company,
 * still assigning it deterministically.
 */
export function chooseRelease(assignment: Assignment, state: RolloutState, sharePercent: number = DEFAULT_CANARY_SHARE_PERCENT): AssignmentChoice {
  const parsedAssignment = assignmentSchema.parse(assignment);
  const parsedState = rolloutStateSchema.parse(state);
  if (parsedState.scope.kind === "company" && parsedState.scope.companyId !== parsedAssignment.companyId) {
    throw new CanaryError(
      "wrong-scope",
      `An assignment for ${parsedAssignment.companyId} never runs ${scopeKey(parsedState.scope)}'s release.`,
    );
  }
  const share = sharePercentSchema.parse(sharePercent);
  const bucket = canaryBucket(parsedAssignment);
  if (parsedState.canary !== null && bucket < share) return { release: parsedState.canary, canary: true, bucket };
  return { release: parsedState.current, canary: false, bucket };
}

// ------------------------------------------------------------ the comparison

/** One side's measured work: how many assignments, how many finished autonomously, what they cost. */
export const canarySampleSchema = z
  .object({
    assignments: z.number().int().positive(),
    autonomous: z.number().int().nonnegative(),
    costMinor: z.bigint().nonnegative(),
    currency: z.enum(["PKR", "USD"]),
  })
  .strict()
  .refine((sample) => sample.autonomous <= sample.assignments, {
    message: "Autonomous assignments are never more than all assignments.",
    path: ["autonomous"],
  });
export type CanarySample = z.infer<typeof canarySampleSchema>;

export type MeasureComparison = {
  measure: "verified-autonomy-rate" | "cost-per-assignment";
  canary: string;
  current: string;
  worse: boolean;
  equal: boolean;
};

export type CanaryComparison = {
  canaryRelease: number;
  currentRelease: number;
  autonomy: MeasureComparison;
  cost: MeasureComparison;
  canaryAssignments: number;
  currentAssignments: number;
  enoughEvidence: boolean;
};

function autonomyText(sample: CanarySample): string {
  const bps = (BigInt(sample.autonomous) * 10_000n) / BigInt(sample.assignments);
  return `${(Number(bps) / 100).toFixed(2)}% (${sample.autonomous}/${sample.assignments} autonomous)`;
}

function costText(sample: CanarySample): string {
  return `${formatMoney({ amountMinor: sample.costMinor, currency: sample.currency })} over ${sample.assignments} assignments`;
}

/**
 * Compare the canary with the current release, exactly. Autonomy rates are
 * compared by cross-multiplication and cost per assignment by cross-
 * multiplication of minor units, so no rounding decides a rollback.
 */
export function compareCanary(input: {
  canaryRelease: number;
  currentRelease: number;
  canary: CanarySample;
  current: CanarySample;
  policy?: CanaryPolicy;
}): CanaryComparison {
  const policy = canaryPolicySchema.parse(input.policy ?? DEFAULT_CANARY_POLICY);
  const canary = canarySampleSchema.parse(input.canary);
  const current = canarySampleSchema.parse(input.current);
  if (canary.currency !== current.currency) {
    throw new CanaryError("currency-mismatch", `Cannot compare ${canary.currency} with ${current.currency}.`);
  }
  const canaryN = BigInt(canary.assignments);
  const currentN = BigInt(current.assignments);
  const canaryA = BigInt(canary.autonomous);
  const currentA = BigInt(current.autonomous);

  const autonomyEqual = canaryA * currentN === currentA * canaryN;
  const autonomyWorse =
    (currentA * canaryN - canaryA * currentN) * 10_000n > BigInt(policy.autonomyToleranceBps) * canaryN * currentN;

  const costEqual = canary.costMinor * currentN === current.costMinor * canaryN;
  const costWorse = canary.costMinor * currentN > current.costMinor * canaryN;

  return {
    canaryRelease: input.canaryRelease,
    currentRelease: input.currentRelease,
    autonomy: {
      measure: "verified-autonomy-rate",
      canary: autonomyText(canary),
      current: autonomyText(current),
      worse: autonomyWorse,
      equal: autonomyEqual,
    },
    cost: {
      measure: "cost-per-assignment",
      canary: costText(canary),
      current: costText(current),
      worse: costWorse,
      equal: costEqual,
    },
    canaryAssignments: canary.assignments,
    currentAssignments: current.assignments,
    enoughEvidence: canary.assignments >= policy.minAssignments && current.assignments >= policy.minAssignments,
  };
}

// ------------------------------------------------------------ the decision

export const rollbackDecisionSchema = z
  .object({
    rollback: z.boolean(),
    /** The release to restore, when a rollback is decided. */
    restoreTo: z.number().int().min(1).nullable(),
    reasons: z.array(z.string()),
  })
  .strict();
export type RollbackDecision = z.infer<typeof rollbackDecisionSchema>;

/** Automatic on a drop: lower verified autonomy, or (if the policy says) higher cost per assignment. */
export function decideRollback(comparison: CanaryComparison, policy: CanaryPolicy = DEFAULT_CANARY_POLICY): RollbackDecision {
  const parsedPolicy = canaryPolicySchema.parse(policy);
  if (!comparison.enoughEvidence) {
    return freezeDeep(
      rollbackDecisionSchema.parse({
        rollback: false,
        restoreTo: null,
        reasons: [`Not enough assignments to decide yet: the policy asks for at least ${parsedPolicy.minAssignments} on each side.`],
      }),
    );
  }
  const reasons: string[] = [];
  if (comparison.autonomy.worse) {
    reasons.push(`Verified autonomy fell: canary ${comparison.autonomy.canary}, current ${comparison.autonomy.current}.`);
  }
  if (parsedPolicy.rollbackOnCostIncrease && comparison.cost.worse) {
    reasons.push(`Cost per assignment rose: canary ${comparison.cost.canary}, current ${comparison.cost.current}.`);
  }
  if (reasons.length === 0) {
    return freezeDeep(
      rollbackDecisionSchema.parse({
        rollback: false,
        restoreTo: null,
        reasons: ["The canary is no worse on the verified autonomy rate or on cost per assignment."],
      }),
    );
  }
  return freezeDeep(rollbackDecisionSchema.parse({ rollback: true, restoreTo: comparison.currentRelease, reasons }));
}

/**
 * Promote a canary to current, keeping the old one in history. A decision is
 * required, and a decision to roll back refuses the promotion.
 */
export function promote(state: RolloutState, decision: RollbackDecision): RolloutState {
  const parsed = rolloutStateSchema.parse(state);
  if (parsed.canary === null) throw new CanaryError("no-canary", "No canary is running to promote.");
  if (decision.rollback) throw new CanaryError("not-promoted", `The canary is not promoted: ${decision.reasons.join(" ")}`);
  return freezeDeep({ ...parsed, current: parsed.canary, canary: null, history: [...parsed.history, parsed.current] });
}

/**
 * The manual rollback: one call, no comparison needed. It abandons a running
 * canary, or restores the release before the current one.
 */
export function rollbackOneStep(state: RolloutState): RolloutState {
  const parsed = rolloutStateSchema.parse(state);
  if (parsed.canary !== null) return freezeDeep({ ...parsed, canary: null });
  const previous = parsed.history.at(-1);
  if (previous === undefined) throw new CanaryError("nothing-to-roll-back", "This rollout has no earlier release to restore.");
  return freezeDeep({ ...parsed, current: previous, canary: null, history: parsed.history.slice(0, -1) });
}

/** Apply an automatic decision: roll back only when it says so. */
export function applyRollback(state: RolloutState, decision: RollbackDecision): RolloutState {
  const parsed = freezeDeep(rolloutStateSchema.parse(state));
  return decision.rollback ? rollbackOneStep(parsed) : parsed;
}
