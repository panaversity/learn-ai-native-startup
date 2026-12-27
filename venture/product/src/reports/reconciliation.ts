// Step 36: reconciling the contribution statement against the month's
// provider bills (Cloudflare, Neon, each model provider, the reviewer's
// invoice). The bills are the outside truth; every difference over the
// tolerance (five percent by default) is either explained by the founder or
// flagged. The bills themselves are never committed: this module takes their
// totals as input and holds no customer data.

import { z } from "zod";
import { type Money, MoneyError, money } from "../core/money.js";
import { type FxRate, fxRateSchema, type MicroUsd, type MonthlyStatement, pkrToUsdMicro, usdToMicroUsd } from "./contribution.js";

export const costCategorySchema = z.enum(["model", "runtime", "privacy-filter", "platform", "review"]);
export type CostCategory = z.infer<typeof costCategorySchema>;

export const billLineSchema = z
  .object({
    /** "Cloudflare", "Neon", "Anthropic", the reviewer's firm... */
    provider: z.string().min(1),
    /** The bill's own service name, when it has one ("Workers", "Containers", "pgvector storage"). */
    service: z.string().min(1).optional(),
    /** The bill total for that provider and service, as text (never a float). */
    amount: z.object({ amount: z.string(), currency: z.enum(["PKR", "USD"]) }).strict(),
    /** Which statement line this bill pays for; the founder assigns it per bill line. */
    category: costCategorySchema,
    /** Why this bill differs from the statement, when the founder knows why. */
    explanation: z.string().min(1).optional(),
  })
  .strict();

export type BillLine = z.input<typeof billLineSchema>;

export type ReconciliationOptions = {
  fx?: FxRate;
  /** A reason for a whole category, including a bill that was never downloaded. */
  explanations?: Partial<Record<CostCategory, string>>;
  /** The tolerance in basis points; 500 = 5 percent. A difference must be strictly over it to be flagged. */
  toleranceBasisPoints?: number;
};

export type ReconciledCategory = {
  category: CostCategory;
  statementMicroUsd: MicroUsd;
  billMicroUsd: MicroUsd;
  /** Bill minus statement: positive means the bill is higher. */
  differenceMicroUsd: MicroUsd;
  /** Exact test, done with integers: is |difference| strictly over the tolerance? */
  overTolerance: boolean;
  /** For reading only, one decimal: "12.5%". "n/a" when both sides are zero. */
  differencePercent: string;
  status: "matches" | "explained" | "unexplained";
  explanation?: string;
  /** The providers whose bills fed this line, for pointing at the right bill. */
  providers: string[];
};

export type Reconciliation = {
  categories: ReconciledCategory[];
  /** True only when no category is unexplained. */
  reconciled: boolean;
  toleranceBasisPoints: number;
  /** The rate a PKR bill was converted at, when one was. */
  fx?: FxRate;
};

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}

/** One bill amount in micro-USD: USD directly, PKR only at an explicit rate. */
function billMicroUsd(amount: Money, fx: FxRate | undefined): MicroUsd {
  if (amount.currency === "USD") return usdToMicroUsd(amount);
  if (fx === undefined) throw new MoneyError("A PKR bill needs an explicit FX rate (fx) to reconcile against a USD statement.");
  return pkrToUsdMicro(amount, fx);
}

/** The statement's month lines, grouped the way a bill is: model, runtime, privacy, platform, review. */
export function statementCosts(statement: MonthlyStatement): Record<CostCategory, MicroUsd> {
  const totals = statement.totals;
  return {
    model: totals.modelCostMicroUsd,
    runtime: totals.runtime.worker + totals.runtime.workflow,
    "privacy-filter": totals.runtime.privacyFilter.microUsd,
    platform: totals.platformCostMicroUsd + totals.workerCostMicroUsd,
    review: totals.review.costMicroUsd,
  };
}

function percentText(difference: bigint, denominator: bigint): string {
  if (denominator === 0n) return "n/a";
  const tenths = (absolute(difference) * 1000n) / denominator;
  return `${tenths / 10n}.${tenths % 10n}%`;
}

/**
 * Reconciles the statement with the bills: per category, the bill total minus
 * the statement total. A difference strictly over the tolerance is
 * "explained" when the founder gave a reason (on a bill line or the category)
 * and "unexplained" otherwise, so it is always flagged or explained, never
 * quietly dropped.
 */
export function reconcileBills(statement: MonthlyStatement, bills: BillLine[], options: ReconciliationOptions = {}): Reconciliation {
  const parsed = bills.map((bill) => billLineSchema.parse(bill));
  const tolerance = options.toleranceBasisPoints ?? 500;
  if (!Number.isInteger(tolerance) || tolerance < 0 || tolerance >= 10_000) {
    throw new MoneyError(`A tolerance must be whole basis points from 0 to 9999, got ${tolerance}.`);
  }
  const fx = options.fx === undefined ? undefined : fxRateSchema.parse(options.fx);
  const statementTotals = statementCosts(statement);

  const categories = costCategorySchema.options.map((category): ReconciledCategory => {
    const lines = parsed.filter((bill) => bill.category === category);
    const billTotal = lines.reduce((sum, bill) => sum + billMicroUsd(money(bill.amount.amount, bill.amount.currency), fx), 0n);
    const statementMicroUsd = statementTotals[category];
    const difference = billTotal - statementMicroUsd;
    const denominator = billTotal !== 0n ? absolute(billTotal) : absolute(statementMicroUsd);
    const overTolerance = denominator !== 0n && absolute(difference) * 10_000n > denominator * BigInt(tolerance);
    const explanations = [
      ...lines.flatMap((bill) => (bill.explanation === undefined ? [] : [bill.explanation])),
      ...(options.explanations?.[category] === undefined ? [] : [options.explanations[category]!]),
    ];
    const explanation = explanations.length === 0 ? undefined : explanations.join("; ");
    const status = !overTolerance ? "matches" : explanation === undefined ? "unexplained" : "explained";
    return {
      category,
      statementMicroUsd,
      billMicroUsd: billTotal,
      differenceMicroUsd: difference,
      overTolerance,
      differencePercent: percentText(difference, denominator),
      status,
      ...(explanation === undefined ? {} : { explanation }),
      providers: [...new Set(lines.map((bill) => bill.provider))].sort(),
    };
  });

  const usedFx = fx !== undefined && parsed.some((bill) => bill.amount.currency === "PKR");
  return {
    categories,
    reconciled: categories.every((category) => category.status !== "unexplained"),
    toleranceBasisPoints: tolerance,
    ...(usedFx ? { fx } : {}),
  };
}
