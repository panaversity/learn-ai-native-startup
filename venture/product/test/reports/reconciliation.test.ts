// Step 36: checking the statement against the provider bills. Every difference
// over five percent is explained or flagged; a difference inside the tolerance
// is a match. Made-up bills, no customer data.

import { describe, expect, it } from "vitest";
import { money, MoneyError } from "../../src/core/money.js";
import type { UsageRow } from "../../src/usage/usage.js";
import { buildContributionStatement, type ContributionInput, type FxRate } from "../../src/reports/contribution.js";
import { reconcileBills, statementCosts, type BillLine } from "../../src/reports/reconciliation.js";

const fx: FxRate = { pkrPerUsd: "280", source: "test rate" };

function usage(companyId: string, jobId: string): UsageRow {
  return {
    id: `u-${jobId}`,
    companyId,
    jobId,
    kind: "close",
    model: "m1",
    tokensIn: 10,
    tokensOut: 5,
    costMicroUsd: 1_000_000,
    reviewMinutes: 0,
    outcome: "accepted",
    at: "2026-12-05T10:00:00Z",
  };
}

function statement(input: Partial<ContributionInput> = {}) {
  return buildContributionStatement({
    month: "2026-12",
    rows: [usage("company-a", "job-1")],
    customers: [{ companyId: "company-a", monthlyFee: { amount: "0.00", currency: "PKR" } }],
    reviewerHourlyCost: { amount: "10.00", currency: "USD" },
    runtime: { workerMicroUsd: 0, workflowMicroUsd: 0 },
    ...input,
  } satisfies ContributionInput);
}

function modelBill(amount: string, explanation?: string): BillLine {
  return {
    provider: "Anthropic",
    amount: { amount, currency: "USD" },
    category: "model",
    ...(explanation === undefined ? {} : { explanation }),
  };
}

describe("reconciliation with the provider bills", () => {
  it("groups the statement's lines the way a bill is grouped", () => {
    const costs = statementCosts(statement());
    expect(costs.model).toBe(1_000_000n);
    expect(costs.runtime).toBe(0n);
    expect(costs["privacy-filter"]).toBe(0n);
    expect(costs.platform).toBe(0n);
    expect(costs.review).toBe(0n);
  });

  it("accepts a bill inside the five percent tolerance", () => {
    const result = reconcileBills(statement(), [modelBill("1.00")]);
    expect(result.reconciled).toBe(true);
    const model = result.categories.find((category) => category.category === "model")!;
    expect(model.status).toBe("matches");
    expect(model.differenceMicroUsd).toBe(0n);
    expect(model.providers).toEqual(["Anthropic"]);
  });

  it("flags a difference over five percent that nobody explained", () => {
    const result = reconcileBills(statement(), [modelBill("1.06")]); // 6 cents on $1.06 = 5.66%
    const model = result.categories.find((category) => category.category === "model")!;
    expect(model.overTolerance).toBe(true);
    expect(model.status).toBe("unexplained");
    expect(model.differenceMicroUsd).toBe(60_000n);
    expect(model.differencePercent).toBe("5.6%");
    expect(result.reconciled).toBe(false);
  });

  it("accepts the same difference when it is explained", () => {
    const result = reconcileBills(statement(), [modelBill("1.06", "the bill includes one retried call the statement recorded as a fallback")]);
    const model = result.categories.find((category) => category.category === "model")!;
    expect(model.overTolerance).toBe(true);
    expect(model.status).toBe("explained");
    expect(model.explanation).toContain("retried call");
    expect(result.reconciled).toBe(true);
  });

  it("takes the five percent boundary exactly (strictly over is flagged)", () => {
    // Statement $0.95 against a $1.00 bill is exactly 5%: not over, so a match.
    const exact = statement({ rows: [{ ...usage("company-a", "job-1"), costMicroUsd: 950_000 }] });
    expect(reconcileBills(exact, [modelBill("1.00")]).categories.find((category) => category.category === "model")!.overTolerance).toBe(false);
    expect(reconcileBills(exact, [modelBill("1.01")]).categories.find((category) => category.category === "model")!.overTolerance).toBe(true);
  });

  it("flags a bill for a line the statement cannot see, unless it is explained", () => {
    const containerBill: BillLine = {
      provider: "Cloudflare",
      service: "Containers",
      amount: { amount: "0.50", currency: "USD" },
      category: "privacy-filter",
    };
    const flagged = reconcileBills(statement(), [modelBill("1.00"), containerBill]);
    const privacy = flagged.categories.find((category) => category.category === "privacy-filter")!;
    expect(privacy.statementMicroUsd).toBe(0n);
    expect(privacy.billMicroUsd).toBe(500_000n);
    expect(privacy.status).toBe("unexplained");
    expect(flagged.reconciled).toBe(false);

    const explained = reconcileBills(statement(), [modelBill("1.00"), { ...containerBill, explanation: "the Container ran in a preview; the statement does not bill it yet" }]);
    expect(explained.categories.find((category) => category.category === "privacy-filter")!.status).toBe("explained");
    expect(explained.reconciled).toBe(true);
  });

  it("flags a statement line with no bill at all, unless the category is explained", () => {
    const noBills = reconcileBills(statement(), []);
    expect(noBills.categories.find((category) => category.category === "model")!.status).toBe("unexplained");
    expect(noBills.reconciled).toBe(false);

    const explained = reconcileBills(statement(), [], { explanations: { model: "the provider's December bill arrives in January" } });
    expect(explained.categories.find((category) => category.category === "model")!.status).toBe("explained");
    expect(explained.reconciled).toBe(true);
  });

  it("converts a PKR bill only at an explicit rate", () => {
    const pkrBill: BillLine = { provider: "The reviewer's firm", amount: { amount: "28000.00", currency: "PKR" }, category: "review" };
    expect(() => reconcileBills(statement(), [pkrBill])).toThrow(MoneyError);
    const converted = reconcileBills(statement(), [pkrBill], { fx });
    const review = converted.categories.find((category) => category.category === "review")!;
    expect(review.billMicroUsd).toBe(100_000_000n); // PKR 28,000 at 280 = $100
    expect(converted.fx).toEqual(fx);
    // A bill in PKR against a statement in USD is a big difference: flagged, not hidden.
    expect(review.status).toBe("unexplained");
  });

  it("reconciles a statement whose runtime bill matches", () => {
    const withRuntime = statement({ runtime: { workerMicroUsd: 200_000, workflowMicroUsd: 300_000 } });
    const result = reconcileBills(withRuntime, [
      modelBill("1.00"),
      { provider: "Cloudflare", service: "Workers", amount: { amount: "0.50", currency: "USD" }, category: "runtime" },
    ]);
    expect(result.reconciled).toBe(true);
    expect(result.categories.find((category) => category.category === "runtime")!.status).toBe("matches");
    expect(result.categories.find((category) => category.category === "runtime")!.billMicroUsd).toBe(500_000n);
  });

  it("uses money's exact parser for the bills", () => {
    expect(() => reconcileBills(statement(), [modelBill("1.001")])).toThrow(MoneyError);
    expect(money("1.05", "USD")).toEqual({ amountMinor: 105n, currency: "USD" });
  });
});
