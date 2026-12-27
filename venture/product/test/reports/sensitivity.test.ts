// Step 36: sensitivity on review rate, model mix and context length, with the
// 50 and 70 percent floors. Made-up rows, exact expected costs.

import { describe, expect, it } from "vitest";
import type { UsageRow } from "../../src/usage/usage.js";
import type { ContributionInput, FxRate } from "../../src/reports/contribution.js";
import { type ModelPrice, runSensitivity } from "../../src/reports/sensitivity.js";

const fx: FxRate = { pkrPerUsd: "280", source: "test rate" };

let counter = 0;
function usage(jobId: string, overrides: Partial<UsageRow> = {}): UsageRow {
  counter += 1;
  return {
    id: `u-${counter}`,
    companyId: "company-a",
    jobId,
    kind: "close",
    model: "m1",
    tokensIn: 1000,
    tokensOut: 500,
    costMicroUsd: 200_000,
    reviewMinutes: 30,
    outcome: "accepted",
    at: "2026-12-05T10:00:00Z",
    ...overrides,
  };
}

const baseInput: ContributionInput = {
  month: "2026-12",
  customers: [{ companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
  reviewerHourlyCost: { amount: "60.00", currency: "USD" },
  runtime: { workerMicroUsd: 0, workflowMicroUsd: 0 },
  fx,
  rows: [usage("job-1"), usage("job-2")],
};

const prices: ModelPrice[] = [
  { model: "m1", inputMicroUsdPerMTok: 1_000_000n, outputMicroUsdPerMTok: 2_000_000n },
  { model: "m2", inputMicroUsdPerMTok: 2_000_000n, outputMicroUsdPerMTok: 4_000_000n },
];

describe("sensitivity", () => {
  it("reads the base month exactly: model, review, direct, cost per job and the floors", () => {
    const report = runSensitivity(baseInput);
    expect(report.base.modelCostMicroUsd).toBe(400_000n);
    expect(report.base.reviewCostMicroUsd).toBe(60_000_000n); // 60 min at $60/h
    expect(report.base.directCostMicroUsd).toBe(60_400_000n);
    expect(report.base.costPerJobMicroUsd).toBe(30_200_000n);
    expect(report.base.floors.at50).toEqual({ amountMinor: 6040n, currency: "USD" });
    expect(report.base.floors.at70).toEqual({ amountMinor: 10067n, currency: "USD" });
    expect(report.base.floors.at50Pkr).toEqual({ amountMinor: 1_691_200n, currency: "PKR" });
    expect(report.base.directCostDeltaMicroUsd).toBe(0n);
  });

  it("scales the review rate exactly, in both directions", () => {
    const report = runSensitivity(baseInput, { reviewRateMultipliers: ["0.5", "1", "2"] });
    expect(report.review.map((row) => row.reviewCostMicroUsd)).toEqual([30_000_000n, 60_000_000n, 120_000_000n]);
    expect(report.review.map((row) => row.directCostDeltaMicroUsd)).toEqual([-30_000_000n, 0n, 60_000_000n]);
    expect(report.review[2].contributionI.usdMicro).toBe(-120_400_000n);
    expect(report.review[2].contributionI.convertedUsdMicro).toBe(8_928_571n - 120_400_000n);
  });

  it("re-prices the month at a model mix and at a longer context", () => {
    const report = runSensitivity(baseInput, {
      modelPrices: prices,
      modelMixes: [{ name: "half m2", shares: [{ model: "m1", basisPoints: 5_000 }, { model: "m2", basisPoints: 5_000 }] }],
      contextLengthMultipliers: ["2"],
    });
    // Base rows at today's prices: 2000 in x $1/MTok + 1000 out x $2/MTok.
    expect(report.pricedBaseModelCostMicroUsd).toBe(4_000n);
    // Half m2: average price 1.5 / 3.0 micro per token.
    expect(report.modelMix[0].modelCostMicroUsd).toBe(6_000n);
    // Double context doubles the input tokens only.
    expect(report.context[0].modelCostMicroUsd).toBe(6_000n);
  });

  it("names the line that moves contribution most: here, review", () => {
    const report = runSensitivity(baseInput, { modelPrices: prices, contextLengthMultipliers: ["2"] });
    expect(report.biggestLine).toEqual({ dimension: "review", name: "review rate x2", directCostDeltaMicroUsd: 60_000_000n });
  });

  it("refuses a mix or a context run without prices, and a mix whose shares are not 100 percent", () => {
    expect(() => runSensitivity(baseInput, { modelMixes: [{ name: "no prices", shares: [{ model: "m1", basisPoints: 10_000 }] }] })).toThrow(/needs modelPrices/);
    expect(() => runSensitivity(baseInput, { contextLengthMultipliers: ["2"] })).toThrow(/needs modelPrices/);
    expect(() =>
      runSensitivity(baseInput, {
        modelPrices: prices,
        modelMixes: [{ name: "short", shares: [{ model: "m1", basisPoints: 9_000 }] }],
      }),
    ).toThrow(/sum to 10000/);
    expect(() =>
      runSensitivity(baseInput, {
        modelPrices: prices,
        modelMixes: [{ name: "unknown", shares: [{ model: "m9", basisPoints: 10_000 }] }],
      }),
    ).toThrow(/No price for model m9/);
  });
});
