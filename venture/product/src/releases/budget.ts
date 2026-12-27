// Step 44: the learning budget.
// Learning (dreaming, gating) costs model money, so each company has a period
// cap in exact minor units and stop rules: no more dreaming when the cap is
// spent, and a pause when the last rounds stopped improving results. The cap
// and the patience are the founder's numbers; these are the shapes.

import { z } from "zod";
import { formatMoney, type Currency } from "../core/money.js";
import { freezeDeep } from "./types.js";

export type BudgetErrorCode = "cap-exceeded" | "currency-mismatch" | "negative-cost";

export class BudgetError extends Error {
  constructor(
    readonly code: BudgetErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BudgetError";
  }
}

/** What one learning round produced. Only "improved" resets the patience. */
export const learningOutcomeSchema = z.enum(["improved", "no-improvement", "failed"]);
export type LearningOutcome = z.infer<typeof learningOutcomeSchema>;

/** One company's learning budget for one period. Money is bigint minor units, never a float. */
export const learningBudgetSchema = z
  .object({
    companyId: z.string().min(1),
    period: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM, for example 2026-12"),
    currency: z.enum(["PKR", "USD"]),
    capMinor: z.bigint().nonnegative(),
    spentMinor: z.bigint().nonnegative(),
    /** Oldest first: the stop rules read the end. */
    outcomes: z.array(learningOutcomeSchema),
  })
  .strict()
  .refine((budget) => budget.spentMinor <= budget.capMinor, {
    message: "Learning spend never exceeds its cap.",
    path: ["spentMinor"],
  });
export type LearningBudget = z.infer<typeof learningBudgetSchema>;

/** TO CONFIRM (founder): how many non-improving rounds in a row pause dreaming. Three is the book's example. */
export const stopRulesSchema = z
  .object({
    patience: z.number().int().min(1).default(3),
  })
  .strict();
export type StopRules = z.infer<typeof stopRulesSchema>;

export const DEFAULT_STOP_RULES: StopRules = freezeDeep({ patience: 3 });

export function newLearningBudget(input: {
  companyId: string;
  period: string;
  currency: Currency;
  capMinor: bigint;
}): LearningBudget {
  return freezeDeep(learningBudgetSchema.parse({ ...input, spentMinor: 0n, outcomes: [] }));
}

export type BudgetStatus = {
  state: "active" | "spent" | "paused";
  canLearn: boolean;
  remainingMinor: bigint;
  reason: string;
};

/** The stop rules, in order: the cap first, then the patience. */
export function budgetStatus(budget: LearningBudget, rules: StopRules = DEFAULT_STOP_RULES): BudgetStatus {
  const parsed = learningBudgetSchema.parse(budget);
  const { patience } = stopRulesSchema.parse(rules);
  const remainingMinor = parsed.capMinor - parsed.spentMinor;
  if (remainingMinor === 0n) {
    return {
      state: "spent",
      canLearn: false,
      remainingMinor,
      reason: `The ${parsed.period} learning budget is spent.`,
    };
  }
  const trailing = parsed.outcomes.slice(-patience);
  if (trailing.length === patience && trailing.every((outcome) => outcome !== "improved")) {
    return {
      state: "paused",
      canLearn: false,
      remainingMinor,
      reason: `The last ${patience} learning rounds did not improve results: dreaming is paused until one does.`,
    };
  }
  return {
    state: "active",
    canLearn: true,
    remainingMinor,
    reason: `Within budget, with ${formatMoney({ amountMinor: remainingMinor, currency: parsed.currency })} left.`,
  };
}

/** Charge one learning round to the budget. The cap is never crossed, not even by one unit. */
export function chargeLearning(budget: LearningBudget, costMinor: bigint, currency: Currency): LearningBudget {
  const parsed = learningBudgetSchema.parse(budget);
  if (currency !== parsed.currency) {
    throw new BudgetError("currency-mismatch", `The budget is in ${parsed.currency}, not ${currency}.`);
  }
  if (costMinor < 0n) throw new BudgetError("negative-cost", "A learning cost cannot be negative.");
  if (parsed.spentMinor + costMinor > parsed.capMinor) {
    throw new BudgetError(
      "cap-exceeded",
      `That would spend ${parsed.spentMinor + costMinor} of ${parsed.capMinor} minor units in ${parsed.period}: the cap stops it.`,
    );
  }
  return freezeDeep(learningBudgetSchema.parse({ ...parsed, spentMinor: parsed.spentMinor + costMinor }));
}

/** Record what a learning round produced, which the stop rules read. */
export function recordOutcome(budget: LearningBudget, outcome: LearningOutcome): LearningBudget {
  const parsed = learningBudgetSchema.parse(budget);
  const value = learningOutcomeSchema.parse(outcome);
  return freezeDeep(learningBudgetSchema.parse({ ...parsed, outcomes: [...parsed.outcomes, value] }));
}
