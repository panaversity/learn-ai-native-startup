// Step 49: the financial model, tested behaviour first. The numbers are small
// and exact on purpose: a test that cannot be done in your head cannot show
// you where the model is wrong. Every test names the rule it protects.
//
// The model is in src/reports/ rather than the step's reports/ folder, because
// this repo keeps its reports in src/reports/ and the typecheck covers them.

import { describe, expect, it } from "vitest";
import type { UsageRow } from "../../src/usage/usage.js";
import { buildContributionStatement, type FxRate } from "../../src/reports/contribution.js";
import {
  AssumptionError,
  breakEvenUnits,
  capTable,
  type CapTableInput,
  directCostPerCustomerFromStatement,
  FinanceError,
  formatCapTable,
  formatMonthlyModel,
  type MonthlyModelInput,
  monthlyModel,
  raiseGuard,
  runwayMonths,
  type ScenarioSet,
  runScenarios,
  usdAssumptionMicroUsd,
} from "../../src/reports/financial-model.js";

const fx: FxRate = { pkrPerUsd: "280", source: "assumed by the founder (not a measured rate)" };

/** A labelled money assumption; the source is short so the tests stay readable. */
function money(amount: string, currency: "PKR" | "USD" = "USD") {
  return { amount, currency, label: "assumed" as const, source: "a planning figure, not a measurement" };
}

/** The base case: one shop a month, the PKR 2,500 hypothesis, nothing fixed yet. */
function baseInput(overrides: Partial<MonthlyModelInput> = {}): MonthlyModelInput {
  return {
    startMonth: "2027-01",
    openingCash: money("0.00"),
    openingCustomers: { value: 0, label: "assumed", source: "no paying customer yet" },
    newCustomersPerMonth: { values: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], label: "assumed", source: "the founder's plan, not a funnel measurement" },
    monthlyChurn: { value: "0", label: "assumed", source: "no customer has stayed a month yet" },
    routes: {
      services: { perNewCustomer: { ...money("2500.00", "PKR"), source: "the price hypothesis in first-price.md" } },
      recurring: { perCustomerPerMonth: { ...money("2500.00", "PKR"), source: "the price hypothesis in first-price.md" } },
      training: { perCustomerPerMonth: money("1000.00", "PKR"), startsAtMonth: 4 },
    },
    directCostPerCustomerMonth: { amount: "5.2075", label: "assumed", source: "unit-economics.md, estimated" },
    fixedCosts: {
      founders: money("0.00"),
      expertReview: money("0.00"),
      hosting: money("0.00"),
      tools: money("0.00"),
    },
    fx,
    ...overrides,
  };
}

function usage(overrides: Partial<UsageRow> = {}): UsageRow {
  return {
    id: "u-1",
    companyId: "company-a",
    jobId: "job-a1",
    kind: "close",
    model: "m1",
    tokensIn: 100,
    tokensOut: 50,
    costMicroUsd: 0,
    reviewMinutes: 0,
    outcome: "accepted",
    at: "2026-12-05T10:00:00Z",
    ...overrides,
  };
}

describe("break-even volume", () => {
  it("needs fixed costs divided by contribution per unit: $9,000 / $6 = 1,500 jobs", () => {
    expect(breakEvenUnits(9_000_000_000n, 6_000_000n)).toBe(1_500n);
  });

  it("rounds up: half a shop does not pay a bill", () => {
    expect(breakEvenUnits(10_000_000n, 3_000_000n)).toBe(4n);
  });

  it("returns null when one unit contributes nothing or less, never Infinity", () => {
    expect(breakEvenUnits(9_000_000_000n, 0n)).toBeNull();
    expect(breakEvenUnits(9_000_000_000n, -1_000_000n)).toBeNull();
  });

  it("returns 0 when there are no fixed costs to cover", () => {
    expect(breakEvenUnits(0n, 6_000_000n)).toBe(0n);
  });
});

describe("runway", () => {
  it("is cash divided by the monthly net burn: $120,000 / $15,000 = 8 months", () => {
    expect(runwayMonths(120_000_000_000n, 15_000_000_000n)).toBe(8n);
  });

  it("is null when there is no burn (zero or a profit), never Infinity", () => {
    expect(runwayMonths(120_000_000_000n, 0n)).toBeNull();
    expect(runwayMonths(120_000_000_000n, -5_000_000n)).toBeNull();
  });

  it("is 0 when there is no cash left", () => {
    expect(runwayMonths(0n, 15_000_000_000n)).toBe(0n);
    expect(runwayMonths(-1n, 15_000_000_000n)).toBe(0n);
  });

  it("floors a part month: a month you cannot pay for is not a month of runway", () => {
    expect(runwayMonths(20_000_000n, 15_000_000n)).toBe(1n);
  });
});

describe("the cap table", () => {
  const twoRounds: CapTableInput = {
    owners: [{ name: "founder", percent: { value: "100", label: "assumed", source: "no founder agreement is signed" } }],
    rounds: [
      {
        name: "round one",
        preMoneyValuation: money("800000.00"),
        amountRaised: money("200000.00"),
        optionPoolPercent: { value: "0", label: "assumed", source: "no pool in this test" },
      },
      {
        name: "round two",
        preMoneyValuation: money("1200000.00"),
        amountRaised: money("400000.00"),
        optionPoolPercent: { value: "0", label: "assumed", source: "no pool in this test" },
      },
    ],
  };

  it("dilutes by multiplication: 100% x 0.8 x 0.75 = 60%, not 45%", () => {
    const table = capTable(twoRounds);
    expect(table.rounds[0]!.holders[0]!.text).toBe("80.00%");
    expect(table.after[0]!.text).toBe("60.00%");
    expect(table.after[0]!.basisPoints).toBe(6_000n);
    // The wrong answer subtracts: 100 - 20 - 25 = 55. The table must not say 55.
    expect(table.after[0]!.basisPoints).not.toBe(5_500n);
  });

  it("keeps the new investor's share and gives every earlier holder the same dilution", () => {
    const table = capTable(twoRounds);
    expect(table.rounds[0]!.investorShare.text).toBe("20.00%");
    expect(table.rounds[1]!.investorShare.text).toBe("25.00%");
    // The first investor is diluted by the second round too: 20% x 0.75 = 15%.
    const firstInvestor = table.rounds[1]!.holders.find((holder) => holder.name === "round one investor");
    expect(firstInvestor?.text).toBe("15.00%");
    // Every holder after every round still sums to the whole company.
    const total = table.rounds[1]!.holders.reduce((sum, holder) => sum + holder.basisPoints, 0n);
    expect(total).toBe(10_000n);
  });

  it("survives a third round: 60% x 0.8 = 48%", () => {
    const table = capTable({
      ...twoRounds,
      rounds: [
        ...twoRounds.rounds,
        {
          name: "round three",
          preMoneyValuation: money("2400000.00"),
          amountRaised: money("600000.00"),
          optionPoolPercent: { value: "0", label: "assumed", source: "no pool in this test" },
        },
      ],
    });
    expect(table.after[0]!.text).toBe("48.00%");
    expect(table.rounds).toHaveLength(3);
  });

  it("tops an option pool up to its target out of the existing holders", () => {
    const table = capTable({
      owners: [{ name: "founder", percent: { value: "100", label: "assumed", source: "no founder agreement is signed" } }],
      rounds: [
        {
          name: "seed",
          preMoneyValuation: money("150000.00"),
          amountRaised: money("50000.00"),
          optionPoolPercent: { value: "10", label: "assumed", source: "a planning pool for future hires" },
        },
      ],
    });
    const pool = table.after.find((holder) => holder.name === "option pool");
    expect(table.after[0]!.text).toBe("65.00%");
    expect(pool?.text).toBe("10.00%");
    expect(table.after.reduce((sum, holder) => sum + holder.basisPoints, 0n)).toBe(10_000n);
  });

  it("refuses a round with no valuation or no money (both halves are needed)", () => {
    const base = twoRounds.rounds[0]!;
    expect(() =>
      capTable({ ...twoRounds, rounds: [{ ...base, preMoneyValuation: money("0.00") }] }),
    ).toThrow(FinanceError);
    expect(() =>
      capTable({ ...twoRounds, rounds: [{ ...base, amountRaised: money("0.00") }] }),
    ).toThrow(/above zero/);
  });

  it("refuses owners whose shares do not sum to 100%", () => {
    expect(() =>
      capTable({
        owners: [
          { name: "founder", percent: { value: "90", label: "assumed", source: "a draft split" } },
        ],
        rounds: twoRounds.rounds,
      }),
    ).toThrow(/sum to exactly 100/);
  });

  it("refuses a cap table that mixes PKR and USD", () => {
    expect(() =>
      capTable({
        owners: [{ name: "founder", percent: { value: "100", label: "assumed", source: "a draft split" } }],
        rounds: [
          {
            name: "seed",
            preMoneyValuation: money("150000.00", "PKR"),
            amountRaised: money("50000.00", "USD"),
            optionPoolPercent: { value: "10", label: "assumed", source: "a planning pool" },
          },
        ],
      }),
    ).toThrow(/one currency/);
  });

  it("prints the table without a name, an email or a phone number", () => {
    const text = formatCapTable(capTable(twoRounds));
    expect(text).toContain("60.00%");
    expect(text).not.toMatch(/@|\+92|0300/);
  });
});

describe("the twelve-month model", () => {
  it("builds twelve months and rolls the label over a year boundary", () => {
    const model = monthlyModel(baseInput({ startMonth: "2026-11" }));
    expect(model.months).toHaveLength(12);
    expect(model.months[0]!.month).toBe("2026-11");
    expect(model.months[2]!.month).toBe("2027-01");
    expect(model.months[11]!.month).toBe("2027-10");
  });

  it("pays services in the joining month, recurring for every shop that stays, and training from its month", () => {
    const model = monthlyModel(baseInput({ startMonth: "2027-01" }));
    const first = model.months[0]!;
    const fourth = model.months[3]!;
    // One shop joins in month 1: services + recurring, no training yet.
    expect(first.revenue.servicesMicroUsd).toBe(8_928_571n);
    expect(first.revenue.recurringMicroUsd).toBe(8_928_571n);
    expect(first.revenue.trainingMicroUsd).toBe(0n);
    // Month 4: four shops, training now offered.
    expect(fourth.customersEnd).toBe(4);
    expect(fourth.revenue.trainingMicroUsd).toBe(14_285_714n);
  });

  it("reconciles cash month to month, from the opening cash to the ending cash", () => {
    const model = monthlyModel(
      baseInput({
        openingCash: money("50.00"),
        fixedCosts: { founders: money("10.00"), expertReview: money("0.00"), hosting: money("0.00"), tools: money("0.00") },
      }),
    );
    expect(model.months[0]!.cashStartMicroUsd).toBe(50_000_000n);
    for (const [index, month] of model.months.entries()) {
      expect(month.cashEndMicroUsd).toBe(month.cashStartMicroUsd + month.netMicroUsd);
      expect(month.netMicroUsd).toBe(month.contributionMicroUsd - month.fixedCosts.totalMicroUsd);
      expect(month.contributionMicroUsd).toBe(month.revenue.totalMicroUsd - month.directCostMicroUsd);
      const previous = model.months[index - 1];
      if (previous !== undefined) expect(month.cashStartMicroUsd).toBe(previous.cashEndMicroUsd);
    }
    expect(model.endingCashMicroUsd).toBe(50_000_000n + model.totals.netMicroUsd);
  });

  it("finds the first month whose contribution covers the fixed costs", () => {
    const model = monthlyModel(
      baseInput({
        // No one-off services in this test: only the monthly fee builds.
        routes: {
          services: { perNewCustomer: money("0.00", "PKR") },
          recurring: { perCustomerPerMonth: money("2500.00", "PKR") },
          training: { perCustomerPerMonth: money("1000.00", "PKR"), startsAtMonth: 4 },
        },
        fixedCosts: { founders: money("10.00"), expertReview: money("0.00"), hosting: money("0.00"), tools: money("0.00") },
      }),
    );
    // $3.721071 a shop-month: month 2 is $7.44, month 3 is $11.16.
    expect(model.months[1]!.netMicroUsd).toBeLessThan(0n);
    expect(model.breakEvenMonth).toBe("2027-03");
  });

  it("counts churn from the shops it starts with, and never below zero", () => {
    const model = monthlyModel(
      baseInput({
        openingCustomers: { value: 2, label: "assumed", source: "a test, not a customer" },
        monthlyChurn: { value: "0.5", label: "assumed", source: "a test, not a measurement" },
        newCustomersPerMonth: { values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], label: "assumed", source: "a test" },
      }),
    );
    expect(model.months[0]!.churnedCustomers).toBe(1);
    expect(model.months[0]!.customersEnd).toBe(1);
    expect(model.months[1]!.churnedCustomers).toBe(1);
    expect(model.months[1]!.customersEnd).toBe(0);
    expect(model.months[2]!.customersEnd).toBe(0);
  });

  it("records every assumption with a label and a source, and none is blank", () => {
    const model = monthlyModel(baseInput());
    expect(model.assumptions.length).toBeGreaterThan(10);
    for (const assumption of model.assumptions) {
      expect(["measured", "assumed"]).toContain(assumption.label);
      expect(assumption.source.trim().length).toBeGreaterThan(0);
    }
  });

  it("prints the table with the break-even month and the assumptions", () => {
    const text = formatMonthlyModel(monthlyModel(baseInput()));
    expect(text).toContain("Break-even month:");
    expect(text).toContain("Assumptions:");
    expect(text).toContain("2027-12");
  });
});

describe("an assumption with no label is refused", () => {
  it("refuses a fixed cost with no label, and says so", () => {
    const input = baseInput();
    const unlabelled = {
      ...input,
      fixedCosts: {
        ...input.fixedCosts,
        hosting: { amount: "0.00", currency: "USD", source: "the free plan" },
      },
    };
    expect(() => monthlyModel(unlabelled as unknown as MonthlyModelInput)).toThrow(AssumptionError);
    expect(() => monthlyModel(unlabelled as unknown as MonthlyModelInput)).toThrow(/label/);
  });

  it("refuses an assumption with a label but no source", () => {
    const input = baseInput();
    const noSource = {
      ...input,
      directCostPerCustomerMonth: { amount: "5.2075", label: "assumed" },
    };
    expect(() => monthlyModel(noSource as unknown as MonthlyModelInput)).toThrow(/source/);
  });

  it("refuses a cap table round with no label on its valuation", () => {
    expect(() =>
      capTable({
        owners: [{ name: "founder", percent: { value: "100", label: "assumed", source: "a draft split" } }],
        rounds: [
          {
            name: "seed",
            preMoneyValuation: { amount: "150000.00", currency: "USD", source: "a planning figure" },
            amountRaised: money("50000.00"),
            optionPoolPercent: { value: "10", label: "assumed", source: "a planning pool" },
          },
        ],
      } as unknown as CapTableInput),
    ).toThrow(/label/);
  });
});

describe("three scenarios", () => {
  const multipliers: ScenarioSet = {
    slow: {
      newCustomers: { value: "0.5", label: "assumed", source: "half the plan, a stress case" },
      price: { value: "1", label: "assumed", source: "the price hypothesis holds" },
      directCost: { value: "2", label: "assumed", source: "review takes twice as long" },
    },
    expected: {
      newCustomers: { value: "1", label: "assumed", source: "the plan" },
      price: { value: "1", label: "assumed", source: "the price hypothesis holds" },
      directCost: { value: "1", label: "assumed", source: "the estimated cost" },
    },
    fast: {
      newCustomers: { value: "2", label: "assumed", source: "twice the plan" },
      price: { value: "1", label: "assumed", source: "the price hypothesis holds" },
      directCost: { value: "1", label: "assumed", source: "the estimated cost" },
    },
  };

  it("runs all three from the caller's multipliers, in the right order", () => {
    const scenarios = runScenarios(
      baseInput({
        newCustomersPerMonth: { values: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], label: "assumed", source: "a test plan" },
      }),
      multipliers,
    );
    expect(scenarios.slow.model.months[0]!.newCustomers).toBe(1);
    expect(scenarios.expected.model.months[0]!.newCustomers).toBe(2);
    expect(scenarios.fast.model.months[0]!.newCustomers).toBe(4);
    expect(scenarios.fast.model.months[11]!.customersEnd).toBeGreaterThan(scenarios.expected.model.months[11]!.customersEnd);
    expect(scenarios.expected.model.months[11]!.customersEnd).toBeGreaterThan(scenarios.slow.model.months[11]!.customersEnd);
  });

  it("scales the price and the direct cost, and keeps fixed costs fixed", () => {
    const scenarios = runScenarios(
      baseInput({
        fixedCosts: { founders: money("100.00"), expertReview: money("0.00"), hosting: money("0.00"), tools: money("0.00") },
      }),
      multipliers,
    );
    const slow = scenarios.slow.model.months[0]!;
    const expected = scenarios.expected.model.months[0]!;
    expect(slow.directCostMicroUsd).toBe(expected.directCostMicroUsd * 2n);
    expect(slow.fixedCosts.totalMicroUsd).toBe(expected.fixedCosts.totalMicroUsd);
    expect(slow.netMicroUsd).toBeLessThan(expected.netMicroUsd);
  });

  it("reports the months of cash and the runway from month one", () => {
    const scenarios = runScenarios(
      baseInput({
        // Only the monthly fee here, so month one can be a loss to measure.
        routes: {
          services: { perNewCustomer: money("0.00", "PKR") },
          recurring: { perCustomerPerMonth: money("2500.00", "PKR") },
          training: { perCustomerPerMonth: money("1000.00", "PKR"), startsAtMonth: 4 },
        },
        openingCash: money("20.00"),
        fixedCosts: { founders: money("10.00"), expertReview: money("0.00"), hosting: money("0.00"), tools: money("0.00") },
      }),
      multipliers,
    );
    for (const name of ["slow", "expected", "fast"] as const) {
      const scenario = scenarios[name];
      expect(scenario.monthsOfCash).toBeGreaterThanOrEqual(0);
      expect(scenario.monthsOfCash).toBeLessThanOrEqual(12);
    }
    // Month one loses $6.278929, so $20 is 3 whole months of that burn.
    expect(scenarios.expected.runwayFromMonthOne).toBe(3n);
    expect(scenarios.slow.runwayFromMonthOne).not.toBeNull();
    expect(scenarios.slow.runwayFromMonthOne!).toBeLessThan(scenarios.expected.runwayFromMonthOne!);
    // The slow case burns more and so has fewer months of cash than the fast one.
    expect(scenarios.slow.monthsOfCash).toBeLessThanOrEqual(scenarios.fast.monthsOfCash);
  });

  it("refuses a scenario with an unlabelled multiplier", () => {
    expect(() =>
      runScenarios(baseInput(), {
        ...multipliers,
        fast: { ...multipliers.fast, newCustomers: { value: "2", source: "twice the plan" } },
      } as unknown as ScenarioSet),
    ).toThrow(/label/);
  });
});

describe("contribution from a step 36 statement", () => {
  it("reads the per-customer direct cost and contribution of one shop-month", () => {
    const statement = buildContributionStatement({
      month: "2026-12",
      rows: [usage({ costMicroUsd: 207_000, reviewMinutes: 30 })],
      customers: [{ companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
      reviewerHourlyCost: { amount: "10.00", currency: "USD" },
      runtime: { workerMicroUsd: 500, workflowMicroUsd: 0 },
      fx,
    });
    const perCustomer = directCostPerCustomerFromStatement(statement);
    expect(perCustomer).not.toBeNull();
    expect(perCustomer!.customers).toBe(1);
    // model $0.2070 + runtime $0.0005 + review 30 min at $10/h = $5.2075
    expect(perCustomer!.directCostMicroUsd).toBe(5_207_500n);
    // PKR 2,500 at 280 = $8.928571, minus the cost = $3.721071
    expect(perCustomer!.contributionMicroUsd).toBe(3_721_071n);
  });

  it("returns null when the statement has no customer to divide by", () => {
    const statement = buildContributionStatement({
      month: "2026-12",
      rows: [],
      customers: [],
      reviewerHourlyCost: { amount: "10.00", currency: "USD" },
      runtime: { workerMicroUsd: 0, workflowMicroUsd: 0 },
    });
    expect(directCostPerCustomerFromStatement(statement)).toBeNull();
  });
});

describe("the choose-two guard on raising", () => {
  it("says do not raise when only one half is true", () => {
    const oneHalf = raiseGuard({ contributionCannotFundGrowth: true, acceptsWhatRaisingCosts: false });
    expect(oneHalf.raise).toBe(false);
    expect(oneHalf.missing).toHaveLength(1);
    expect(oneHalf.missing[0]).toMatch(/control/);
  });

  it("says raise can be weighed only when both halves are true", () => {
    const both = raiseGuard({ contributionCannotFundGrowth: true, acceptsWhatRaisingCosts: true });
    expect(both.raise).toBe(true);
    expect(both.missing).toEqual([]);
  });

  it("says do not raise when the company can fund its own growth", () => {
    const ownMoney = raiseGuard({ contributionCannotFundGrowth: false, acceptsWhatRaisingCosts: true });
    expect(ownMoney.raise).toBe(false);
    expect(ownMoney.missing[0]).toMatch(/bigger bill/);
  });
});

describe("micro-USD assumptions", () => {
  it("reads six decimals exactly, without a float", () => {
    expect(usdAssumptionMicroUsd({ amount: "5.2075", label: "assumed", source: "a test" })).toBe(5_207_500n);
    expect(usdAssumptionMicroUsd({ amount: "0.000001", label: "assumed", source: "a test" })).toBe(1n);
  });
});
