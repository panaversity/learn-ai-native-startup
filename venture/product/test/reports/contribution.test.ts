// Step 36: the monthly contribution statement. Made-up usage rows, exact
// expected numbers, and the rules that must never bend: two currencies are
// never summed, the privacy filter is its own line, review minutes are the
// biggest line, and no customer name reaches a report.

import { describe, expect, it } from "vitest";
import { addMoney, money, MoneyError } from "../../src/core/money.js";
import type { UsageRow } from "../../src/usage/usage.js";
import {
  allocateExact,
  buildContributionStatement,
  type ContributionInput,
  formatContribution,
  formatContributionStatement,
  formatMicroUsd,
  type FxRate,
  meetsMargin,
  priceFloor,
  priceFloors,
  roundMicroUsdToUsd,
  sumByCurrency,
} from "../../src/reports/contribution.js";

const fx: FxRate = { pkrPerUsd: "280", source: "assumed by the founder (not a measured rate)" };

let counter = 0;
function usage(companyId: string, jobId: string, overrides: Partial<UsageRow> = {}): UsageRow {
  counter += 1;
  return {
    id: `u-${counter}`,
    companyId,
    jobId,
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

function input(overrides: Partial<ContributionInput> = {}): ContributionInput {
  return {
    month: "2026-12",
    rows: [],
    customers: [],
    reviewerHourlyCost: { amount: "10.00", currency: "USD" },
    runtime: { workerMicroUsd: 0, workflowMicroUsd: 0 },
    ...overrides,
  };
}

describe("the monthly contribution statement", () => {
  it("builds per-customer and per-worker totals from the same rows", () => {
    const statement = buildContributionStatement(
      input({
        customers: [
          { companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } },
          { companyId: "company-b", monthlyFee: { amount: "5000.00", currency: "PKR" } },
        ],
        runtime: { workerMicroUsd: 300_000, workflowMicroUsd: 200_000 },
        platform: { sharedMicroUsd: 400_000, byWorkerMicroUsd: { closer: 600_000, categorizer: 100_000 } },
        fx,
        rows: [
          usage("company-a", "job-a1", { workerId: "closer", costMicroUsd: 100_000, reviewMinutes: 30 }),
          usage("company-a", "job-a2", { workerId: "closer", costMicroUsd: 200_000, reviewMinutes: 30 }),
          usage("company-b", "job-b1", { workerId: "categorizer", costMicroUsd: 300_000, reviewMinutes: 60 }),
          usage("company-b", "job-b2", { workerId: "closer", costMicroUsd: 400_000, reviewMinutes: 0 }),
        ],
      }),
    );

    // Customers are labelled in sorted company order, never by name.
    expect(statement.customers.map((customer) => customer.label)).toEqual(["customer-1", "customer-2"]);

    // Per customer: model cost is the rows' costMicroUsd, review split by minutes.
    expect(statement.customers[0].modelCostMicroUsd).toBe(300_000n);
    expect(statement.customers[1].modelCostMicroUsd).toBe(700_000n);
    expect(statement.customers[0].review.costMicroUsd).toBe(10_000_000n); // 60 min at $10/h
    expect(statement.customers[1].review.costMicroUsd).toBe(10_000_000n); // 60 min at $10/h

    // Per worker: direct model cost follows the rows, revenue is the fee allocation.
    expect(statement.workers.map((worker) => worker.label)).toEqual(["worker-1", "worker-2"]);
    expect(statement.workers[0].modelCostMicroUsd).toBe(300_000n); // categorizer
    expect(statement.workers[1].modelCostMicroUsd).toBe(700_000n); // closer
    expect(statement.workers[0].revenue).toEqual([{ amountMinor: 250_000n, currency: "PKR" }]);
    expect(statement.workers[1].revenue).toEqual([{ amountMinor: 500_000n, currency: "PKR" }]);
    expect(statement.workers.every((worker) => worker.revenueIsAllocation)).toBe(true);

    // Nothing is lost in the splits: every part sums to the whole.
    expect(statement.customers.reduce((sum, customer) => sum + customer.review.costMicroUsd, 0n)).toBe(statement.totals.review.costMicroUsd);
    expect(statement.customers.reduce((sum, customer) => sum + customer.modelCostMicroUsd, 0n)).toBe(statement.totals.modelCostMicroUsd);
    expect(statement.customers.reduce((sum, customer) => sum + customer.runtime.worker, 0n)).toBe(statement.totals.runtime.worker);
    expect(statement.customers.reduce((sum, customer) => sum + customer.workerCostMicroUsd, 0n)).toBe(statement.totals.workerCostMicroUsd);
    expect(sumByCurrency(statement.workers.flatMap((worker) => worker.revenue))).toEqual(statement.totals.revenue);

    // Contribution I and II are the same revenue minus more costs.
    expect(statement.customers[1].contributionI.usdMicro).toBe(-10_950_000n);
    expect(statement.customers[1].contributionII.usdMicro).toBe(-11_450_000n);
    expect(statement.customers[1].contributionII.usdMicro).toBeLessThan(statement.customers[1].contributionI.usdMicro);
  });

  it("keeps a customer with no calls in the totals, and says its revenue went to no worker", () => {
    const statement = buildContributionStatement(
      input({
        customers: [
          { companyId: "company-a", monthlyFee: { amount: "1000.00", currency: "PKR" } },
          { companyId: "company-b", monthlyFee: { amount: "2000.00", currency: "PKR" } },
        ],
        rows: [usage("company-a", "job-a1", { workerId: "closer" })],
      }),
    );
    expect(statement.totals.revenue).toEqual([{ amountMinor: 300_000n, currency: "PKR" }]);
    expect(statement.totals.unallocated.revenue).toEqual([{ amountMinor: 200_000n, currency: "PKR" }]);
    expect(sumByCurrency(statement.workers.flatMap((worker) => worker.revenue))).toEqual([{ amountMinor: 100_000n, currency: "PKR" }]);
  });

  it("refuses usage for a company with no billing row instead of guessing its revenue", () => {
    expect(() => buildContributionStatement(input({ rows: [usage("company-x", "job-x")] }))).toThrow(/no billing row/);
  });

  it("never sums two currencies: the PKR line and the USD line stay apart without an explicit rate", () => {
    const statement = buildContributionStatement(
      input({
        customers: [{ companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
        rows: [usage("company-a", "job-1", { costMicroUsd: 100_000, reviewMinutes: 60 })],
      }),
    );
    const contribution = statement.totals.contributionI;
    expect(contribution.byCurrency.map((amount) => amount.currency)).toEqual(["PKR", "USD"]);
    expect(contribution.usdMicro).toBe(-10_100_000n); // no USD revenue, only USD costs
    expect(contribution.convertedUsdMicro).toBeUndefined();

    // The step 17 money rule itself refuses the two: the report does not invent a rate.
    expect(() => addMoney(contribution.byCurrency[0], contribution.byCurrency[1])).toThrow(MoneyError);

    // With a rate the founder stated, the same month has one USD number.
    const withRate = buildContributionStatement(
      input({
        customers: [{ companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
        rows: [usage("company-a", "job-1", { costMicroUsd: 100_000, reviewMinutes: 60 })],
        fx,
      }),
    );
    expect(withRate.totals.contributionI.convertedUsdMicro).toBe(8_928_571n - 10_100_000n);
    expect(formatContribution(withRate.totals.contributionI, fx)).toContain("converted at 280 PKR/USD");
  });

  it("refuses a PKR reviewer cost without an FX rate", () => {
    expect(() =>
      buildContributionStatement(
        input({
          customers: [{ companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
          reviewerHourlyCost: { amount: "2800.00", currency: "PKR" },
          rows: [usage("company-a", "job-1", { reviewMinutes: 10 })],
        }),
      ),
    ).toThrow(/explicit FX rate/);
  });

  it("shows a negative contribution when review costs more than the fee", () => {
    const statement = buildContributionStatement(
      input({
        customers: [{ companyId: "company-a", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
        fx,
        rows: [usage("company-a", "job-1", { costMicroUsd: 500_000, reviewMinutes: 60 })],
      }),
    );
    const contribution = statement.totals.contributionI;
    expect(contribution.usdMicro).toBeLessThan(0n);
    expect(contribution.convertedUsdMicro!).toBeLessThan(0n);
    expect(contribution.convertedUsdMicro!).toBe(8_928_571n - 10_500_000n);
    // The fee, converted, is less than what the job cost: the contribution is below cost.
    expect(statement.totals.directCostMicroUsd).toBe(10_500_000n);
    expect(contribution.convertedUsdMicro! + statement.totals.directCostMicroUsd).toBe(8_928_571n);
  });

  it("gives the privacy filter Container its own line, and 0 is 'not measured', never 'free'", () => {
    const unmeasured = buildContributionStatement(
      input({
        customers: [{ companyId: "company-a", monthlyFee: { amount: "0.00", currency: "PKR" } }],
        runtime: { workerMicroUsd: 100_000, workflowMicroUsd: 50_000 },
        rows: [usage("company-a", "job-1", { costMicroUsd: 10_000, reviewMinutes: 0 })],
      }),
    );
    expect(unmeasured.totals.runtime.privacyFilter).toEqual({ microUsd: 0n, measured: false });
    // It is its own line in the direct cost, not folded into runtime.
    expect(unmeasured.totals.directCostMicroUsd).toBe(10_000n + 100_000n + 50_000n + 0n + 0n);
    const text = formatContributionStatement(unmeasured);
    expect(text).toContain("runtime privacy  not measured (step 31 Container)");
    expect(text).toContain("runtime worker");
    expect(text).toContain("runtime workflow");

    const measured = buildContributionStatement(
      input({
        customers: [
          { companyId: "company-a", monthlyFee: { amount: "0.00", currency: "PKR" } },
          { companyId: "company-b", monthlyFee: { amount: "0.00", currency: "PKR" } },
        ],
        runtime: { workerMicroUsd: 0, workflowMicroUsd: 0, privacyFilterMicroUsd: 500_000 },
        rows: [usage("company-a", "job-a", { workerId: "closer" }), usage("company-b", "job-b", { workerId: "closer" })],
      }),
    );
    expect(measured.totals.runtime.privacyFilter).toEqual({ microUsd: 500_000n, measured: true });
    expect(measured.customers.map((customer) => customer.runtime.privacyFilter)).toEqual([
      { microUsd: 250_000n, measured: true },
      { microUsd: 250_000n, measured: true },
    ]);
    expect(formatContributionStatement(measured)).toContain("runtime privacy  USD 0.250000");
  });

  it("prints no customer name or company id, aggregate labels only", () => {
    const statement = buildContributionStatement(
      input({
        customers: [{ companyId: "acme-customer", monthlyFee: { amount: "2500.00", currency: "PKR" } }],
        rows: [usage("acme-customer", "job-1", { workerId: "closer" })],
      }),
    );
    const text = formatContributionStatement(statement);
    expect(text).not.toContain("acme-customer");
    expect(text).not.toContain("closer");
    expect(text).toContain("customer-1");
    expect(text).toContain("worker-1");
  });

  it("splits exactly: every part is a whole micro-USD and they sum to the total", () => {
    expect(allocateExact(10n, [1n, 1n, 1n])).toEqual([4n, 3n, 3n]);
    expect(allocateExact(1n, [1n, 1n])).toEqual([1n, 0n]);
    expect(allocateExact(-10n, [1n, 1n, 1n])).toEqual([-4n, -3n, -3n]);
    expect(allocateExact(7n, [0n, 0n])).toEqual([0n, 0n]);
    const parts = allocateExact(123_457n, [5n, 3n, 2n]);
    expect(parts.reduce((sum, part) => sum + part, 0n)).toBe(123_457n);
  });

  it("keeps micro-USD exact and rounds to the cent only for display", () => {
    expect(formatMicroUsd(207_000n)).toBe("USD 0.207000");
    expect(formatMicroUsd(-5_207_500n)).toBe("USD -5.207500");
    expect(roundMicroUsdToUsd(207_000n)).toEqual({ amountMinor: 21n, currency: "USD" });
    expect(roundMicroUsdToUsd(204_999n)).toEqual({ amountMinor: 20n, currency: "USD" });
    expect(() => addMoney(money("1.00", "PKR"), money("1.00", "USD"))).toThrow(MoneyError);
  });

  it("sets the 50 and 70 percent price floors, rounded up so the floor is never below the margin", () => {
    expect(priceFloor(4_000_000n, 5_000, "USD")).toEqual({ amountMinor: 800n, currency: "USD" });
    expect(priceFloor(4_000_000n, 7_000, "USD")).toEqual({ amountMinor: 1334n, currency: "USD" });
    expect(priceFloors(4_000_000n, "USD")).toEqual({ at50: { amountMinor: 800n, currency: "USD" }, at70: { amountMinor: 1334n, currency: "USD" } });
    expect(priceFloor(4_000_000n, 7_000, "PKR", fx)).toEqual({ amountMinor: 373_334n, currency: "PKR" });
    expect(() => priceFloor(4_000_000n, 7_000, "PKR")).toThrow(MoneyError);
    expect(() => priceFloor(-1n, 5_000, "USD")).toThrow(/credit/);
    expect(() => priceFloor(1n, 10_000, "USD")).toThrow(/margin/);

    expect(meetsMargin(money("8.00", "USD"), 4_000_000n, 5_000)).toBe(true);
    expect(meetsMargin(money("7.99", "USD"), 4_000_000n, 5_000)).toBe(false);
    expect(meetsMargin(money("13.34", "USD"), 4_000_000n, 7_000)).toBe(true);
    expect(meetsMargin(money("13.33", "USD"), 4_000_000n, 7_000)).toBe(false);
  });
});
