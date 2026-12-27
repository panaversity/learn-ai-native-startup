// Step 44: the learning budget.
// The period cap is exact (bigint minor units) and is never crossed; dreaming
// pauses after a run of rounds that did not improve, and one improvement
// resets it.

import { describe, expect, it } from "vitest";
import {
  BudgetError,
  budgetStatus,
  chargeLearning,
  learningBudgetSchema,
  newLearningBudget,
  recordOutcome,
  type LearningBudget,
} from "../../src/releases/budget.js";

function budget(
  overrides: Partial<Pick<LearningBudget, "companyId" | "period" | "currency" | "capMinor">> = {},
): LearningBudget {
  return newLearningBudget({ companyId: "company-a", period: "2026-12", currency: "PKR", capMinor: 1000n, ...overrides });
}

describe("the learning budget", () => {
  it("stops at the cap and never overspends", () => {
    const half = chargeLearning(budget(), 400n, "PKR");
    const full = chargeLearning(half, 600n, "PKR");
    expect(full.spentMinor).toBe(1000n);
    expect(budgetStatus(full)).toMatchObject({ state: "spent", canLearn: false, remainingMinor: 0n });

    expect(() => chargeLearning(full, 1n, "PKR")).toThrow(BudgetError);
    expect(() => chargeLearning(half, 601n, "PKR")).toThrow(/cap/);
    expect(half.spentMinor).toBe(400n);
  });

  it("keeps the cap in exact minor units, never a float", () => {
    const spent = chargeLearning(budget(), 1n, "PKR");
    expect(spent.spentMinor).toBe(1n);
    expect(() => learningBudgetSchema.parse({ ...budget(), spentMinor: 1001n })).toThrow();
  });

  it("refuses another currency and a negative cost", () => {
    expect(() => chargeLearning(budget(), 10n, "USD")).toThrow(BudgetError);
    expect(() => chargeLearning(budget(), -1n, "PKR")).toThrow(BudgetError);
  });

  it("pauses after three rounds without improvement, and an improvement resets it", () => {
    let b = budget();
    b = recordOutcome(b, "no-improvement");
    b = recordOutcome(b, "failed");
    expect(budgetStatus(b).canLearn).toBe(true);

    b = recordOutcome(b, "no-improvement");
    expect(budgetStatus(b)).toMatchObject({ state: "paused", canLearn: false });

    b = recordOutcome(b, "improved");
    expect(budgetStatus(b).canLearn).toBe(true);
  });

  it("treats a failure as no improvement", () => {
    let b = budget();
    for (let i = 0; i < 3; i += 1) b = recordOutcome(b, "failed");
    expect(budgetStatus(b).state).toBe("paused");
  });

  it("takes the founder's patience, not a hard-coded three", () => {
    let b = budget();
    b = recordOutcome(b, "no-improvement");
    b = recordOutcome(b, "no-improvement");
    expect(budgetStatus(b, { patience: 2 }).state).toBe("paused");
    expect(budgetStatus(b, { patience: 3 }).state).toBe("active");
  });

  it("keeps each company's budget separate", () => {
    const a = chargeLearning(budget(), 100n, "PKR");
    const b = budget({ companyId: "company-b" });
    expect(a.spentMinor).toBe(100n);
    expect(b.spentMinor).toBe(0n);
    expect(budgetStatus(b).canLearn).toBe(true);
  });

  it("is immutable: charging returns a new budget", () => {
    const before = budget();
    const after = chargeLearning(before, 100n, "PKR");
    expect(before.spentMinor).toBe(0n);
    expect(after.spentMinor).toBe(100n);
    expect(Object.isFrozen(after)).toBe(true);
  });
});
