// Step 36: the monthly contribution statement, per customer and per worker,
// built from the step 25 usage rows. Contribution I is a customer's revenue
// minus the direct costs of their jobs (model calls, runtime, review time);
// Contribution II also subtracts what it costs to run the workers and the
// platform. Everything is a pure function over rows, so the tests use made-up
// jobs, and money is exact integer arithmetic: micro-USD (bigint) for the costs
// usage rows record, and the step 17 Money (minor units + currency) for
// revenue and prices. Two currencies are never summed into one number without
// an explicit FX rate the founder supplied.

import { z } from "zod";
import { addMoney, type Currency, formatMoney, type Money, MoneyError, money } from "../core/money.js";
import { type UsageRow, usageRowSchema } from "../usage/usage.js";

// ---------------------------------------------------------------------------
// Exact units and decimals
// ---------------------------------------------------------------------------

/** Micro-USD: 1 USD = 1,000,000. The unit a usage row records model cost in. */
export type MicroUsd = bigint;
export const MICRO_USD_PER_USD = 1_000_000n;
export const MICRO_USD_PER_CENT = 10_000n;

/** A report input that cannot be trusted or combined; named so a test can see it. */
export class ReportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReportError";
  }
}

/** An exact decimal as a fraction of bigints. A float never touches money. */
export type Fraction = { readonly numerator: bigint; readonly denominator: bigint };

function gcd(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left;
  let b = right < 0n ? -right : right;
  while (b !== 0n) [a, b] = [b, a % b];
  return a === 0n ? 1n : a;
}

export function reduceFraction(value: Fraction): Fraction {
  if (value.denominator === 0n) throw new MoneyError("A fraction cannot have denominator 0.");
  const sign = value.denominator < 0n ? -1n : 1n;
  const numerator = sign * value.numerator;
  const denominator = sign * value.denominator;
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

/** "0.5" -> 1/2, "280" -> 280/1, "1.25e2" -> 125. Exact; refuses anything else. */
export function decimalFraction(text: string): Fraction {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text.trim());
  if (!match) throw new MoneyError(`Not an exact decimal: ${text}`);
  const sign = match[1] === "-" ? -1n : 1n;
  const whole = match[2]!;
  const digits = match[3] ?? "";
  const exponent = Number(match[4] ?? "0");
  if (!Number.isSafeInteger(exponent)) throw new MoneyError(`Exponent out of range: ${text}`);
  let numerator = sign * BigInt(whole + digits);
  let denominator = 10n ** BigInt(digits.length);
  if (exponent > 0) numerator *= 10n ** BigInt(exponent);
  if (exponent < 0) denominator *= 10n ** BigInt(-exponent);
  return reduceFraction({ numerator, denominator });
}

/** A fraction to the nearest integer, halves away from zero. */
export function roundFraction(value: Fraction): bigint {
  if (value.denominator <= 0n) throw new MoneyError("A fraction's denominator must be positive.");
  const negative = value.numerator < 0n;
  const absolute = negative ? -value.numerator : value.numerator;
  let whole = absolute / value.denominator;
  const remainder = absolute % value.denominator;
  if (remainder * 2n >= value.denominator) whole += 1n;
  return negative ? -whole : whole;
}

/** Floor division for bigints (bigint `/` truncates toward zero). */
function floorDiv(value: bigint, divisor: bigint): bigint {
  if (divisor <= 0n) throw new MoneyError("floorDiv needs a positive divisor.");
  const quotient = value / divisor;
  return value % divisor !== 0n && value < 0n ? quotient - 1n : quotient;
}

/** Ceiling division for bigints (exact, any sign, positive divisor). */
export function ceilDiv(value: bigint, divisor: bigint): bigint {
  return -floorDiv(-value, divisor);
}

// ---------------------------------------------------------------------------
// Micro-USD and Money
// ---------------------------------------------------------------------------

/** A whole micro-USD amount as bigint; a fraction or an unsafe number is refused. */
export function microUsd(value: number | bigint): MicroUsd {
  if (typeof value === "bigint") return value;
  if (!Number.isSafeInteger(value)) throw new MoneyError(`Micro-USD must be a whole, safe integer, got ${value}`);
  return BigInt(value);
}

/** USD Money (cents) to exact micro-USD. */
export function usdToMicroUsd(amount: Money): MicroUsd {
  if (amount.currency !== "USD") throw new MoneyError(`Only USD has a micro-USD form, not ${amount.currency}.`);
  return amount.amountMinor * MICRO_USD_PER_CENT;
}

/** Micro-USD to Money only when it is a whole number of cents; otherwise use the rounding form. */
export function microUsdToUsdExact(amount: MicroUsd): Money {
  if (amount % MICRO_USD_PER_CENT !== 0n) throw new MoneyError(`${amount} micro-USD is not a whole number of cents.`);
  return { amountMinor: amount / MICRO_USD_PER_CENT, currency: "USD" };
}

/** Micro-USD to Money for display: halves away from zero, and the rest is a documented rounding. */
export function roundMicroUsdToUsd(amount: MicroUsd): Money {
  return { amountMinor: roundFraction({ numerator: amount, denominator: MICRO_USD_PER_CENT }), currency: "USD" };
}

/** Exact text: "USD -5.207500" (six decimals, never rounded). */
export function formatMicroUsd(amount: MicroUsd): string {
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const whole = absolute / MICRO_USD_PER_USD;
  const fraction = (absolute % MICRO_USD_PER_USD).toString().padStart(6, "0");
  return `USD ${negative ? "-" : ""}${whole}.${fraction}`;
}

/** Exact minutes: 30_500_000 micro-minutes -> "30.5". */
export function formatMicroMinutes(microMinutes: bigint): string {
  const negative = microMinutes < 0n;
  const absolute = negative ? -microMinutes : microMinutes;
  const whole = absolute / 1_000_000n;
  const fraction = (absolute % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction === "" ? "" : `.${fraction}`}`;
}

/**
 * Review minutes to millionths of a minute. The input is a JS number, so it is
 * read through its exact decimal text once; the row's own precision is much
 * coarser than a micro-minute.
 */
export function minutesToMicroMinutes(minutes: number): bigint {
  if (!Number.isFinite(minutes) || minutes < 0) throw new ReportError(`Review minutes must be a finite number >= 0, got ${minutes}`);
  const exact = decimalFraction(String(minutes));
  return roundFraction({ numerator: exact.numerator * 1_000_000n, denominator: exact.denominator });
}

/** One review line: micro-minutes at an hourly cost in micro-USD, rounded once. */
export function reviewCostMicroUsd(microMinutes: bigint, hourlyMicroUsd: MicroUsd): MicroUsd {
  return roundFraction({ numerator: microMinutes * hourlyMicroUsd, denominator: 60_000_000n });
}

/** Sums Money per currency with the step 17 rule: addMoney refuses two currencies. */
export function sumByCurrency(amounts: Money[]): Money[] {
  const byCurrency = new Map<Currency, Money>();
  for (const amount of amounts) {
    const soFar = byCurrency.get(amount.currency) ?? { amountMinor: 0n, currency: amount.currency };
    byCurrency.set(amount.currency, addMoney(soFar, amount));
  }
  return [...byCurrency.values()].sort((left, right) => (left.currency < right.currency ? -1 : 1));
}

// ---------------------------------------------------------------------------
// FX: only when the founder states the rate and its source
// ---------------------------------------------------------------------------

export const fxRateSchema = z
  .object({
    /** PKR per USD, as exact text ("280"). */
    pkrPerUsd: z.string().regex(/^\d+(\.\d+)?$/, "The rate must be a positive decimal, as text."),
    /** Where the rate comes from ("assumed by the founder", a bank's rate, a bill's rate). */
    source: z.string().min(1),
  })
  .strict();
export type FxRate = z.infer<typeof fxRateSchema>;

function rateFraction(fx: FxRate): Fraction {
  const rate = decimalFraction(fx.pkrPerUsd);
  if (rate.numerator <= 0n) throw new MoneyError(`The FX rate must be positive, got ${fx.pkrPerUsd}.`);
  return rate;
}

/** PKR Money to micro-USD at an explicit rate. Never called without one. */
export function pkrToUsdMicro(amount: Money, fx: FxRate): MicroUsd {
  if (amount.currency !== "PKR") throw new MoneyError(`pkrToUsdMicro takes PKR, not ${amount.currency}.`);
  const rate = rateFraction(fx);
  // paisa / 100 PKR/USD = USD, times 1e6 micro: paisa * 1e4 / rate.
  return roundFraction({ numerator: amount.amountMinor * 10_000n * rate.denominator, denominator: rate.numerator });
}

/** Micro-USD to PKR Money at an explicit rate, rounded to the paisa. */
export function usdMicroToPkr(amount: MicroUsd, fx: FxRate): Money {
  const rate = rateFraction(fx);
  // micro / 1e6 USD * PKR/USD * 100 paisa: micro * rate / 1e4.
  return { amountMinor: roundFraction({ numerator: amount * rate.numerator, denominator: 10_000n * rate.denominator }), currency: "PKR" };
}

function requiredFx(fx: FxRate | undefined, forWhat: string): FxRate {
  if (fx === undefined) throw new MoneyError(`${forWhat} needs an explicit FX rate (fx): two currencies are never summed without one.`);
  return fx;
}

// ---------------------------------------------------------------------------
// Contribution: per currency, never one number across currencies
// ---------------------------------------------------------------------------

export type Contribution = {
  /**
   * The display view, in each currency's minor unit (PKR paisa, USD cents):
   * revenue per currency minus the USD costs, rounded to the cent. Each line is
   * exact within its currency; the exact USD figure is usdMicro.
   */
  byCurrency: Money[];
  /** Exact: USD revenue (cents -> micro) minus every USD cost. Never includes PKR. */
  usdMicro: MicroUsd;
  /** Only with an explicit FX rate: PKR revenue converted and added to usdMicro. */
  convertedUsdMicro?: MicroUsd;
};

/** Revenue minus costs, kept per currency; the single USD number only with an FX rate. */
export function contributionOf(revenue: Money[], costsMicroUsd: MicroUsd, fx?: FxRate): Contribution {
  const summed = sumByCurrency(revenue);
  const usdRevenue = summed.find((amount) => amount.currency === "USD");
  const usdMicro = (usdRevenue === undefined ? 0n : usdRevenue.amountMinor * MICRO_USD_PER_CENT) - costsMicroUsd;

  const byCurrency: Money[] = summed.map((amount) =>
    amount.currency === "USD" ? addMoney(amount, roundMicroUsdToUsd(-costsMicroUsd)) : amount,
  );
  if (usdRevenue === undefined && costsMicroUsd !== 0n) byCurrency.push(roundMicroUsdToUsd(-costsMicroUsd));

  const pkrRevenue = summed.find((amount) => amount.currency === "PKR");
  const converted = fx === undefined ? undefined : usdMicro + (pkrRevenue === undefined ? 0n : pkrToUsdMicro(pkrRevenue, fx));
  return converted === undefined ? { byCurrency, usdMicro } : { byCurrency, usdMicro, convertedUsdMicro: converted };
}

/** One line for a statement: each currency apart, then the converted number if there is a rate. */
export function formatContribution(contribution: Contribution, fx?: FxRate): string {
  const parts = contribution.byCurrency.map((amount) => formatMoney(amount));
  if (contribution.convertedUsdMicro !== undefined) {
    parts.push(`${formatMicroUsd(contribution.convertedUsdMicro)} converted${fx === undefined ? "" : ` at ${fx.pkrPerUsd} PKR/USD (${fx.source})`}`);
  } else if (contribution.byCurrency.some((amount) => amount.currency === "PKR")) {
    parts.push("no single USD number: no FX rate");
  }
  return parts.length === 0 ? "USD 0.00" : parts.join(" | ");
}

// ---------------------------------------------------------------------------
// Price floor and margin
// ---------------------------------------------------------------------------

/** A margin in basis points (5000 = 50 percent). */
export function checkMargin(marginBasisPoints: number): bigint {
  if (!Number.isInteger(marginBasisPoints) || marginBasisPoints < 0 || marginBasisPoints >= 10_000) {
    throw new ReportError(`A margin must be whole basis points from 0 to 9999, got ${marginBasisPoints}.`);
  }
  return BigInt(marginBasisPoints);
}

/**
 * The lowest price that still reaches the margin: price x (1 - margin) = cost,
 * rounded up to the currency's minor unit so the floor is never below the target.
 */
export function priceFloor(costMicroUsd: MicroUsd, marginBasisPoints: number, currency: Currency, fx?: FxRate): Money {
  const margin = checkMargin(marginBasisPoints);
  if (costMicroUsd < 0n) throw new ReportError("A price floor needs a cost, not a credit.");
  const neededMicro = ceilDiv(costMicroUsd * 10_000n, 10_000n - margin);
  if (currency === "USD") return { amountMinor: ceilDiv(neededMicro, MICRO_USD_PER_CENT), currency };
  const rate = rateFraction(requiredFx(fx, "A PKR price floor"));
  const paisa = ceilDiv(neededMicro * rate.numerator * 100n, rate.denominator * MICRO_USD_PER_USD);
  return { amountMinor: paisa, currency };
}

/** The 50 and 70 percent floors the step asks for. */
export function priceFloors(costMicroUsd: MicroUsd, currency: Currency, fx?: FxRate): { at50: Money; at70: Money } {
  return { at50: priceFloor(costMicroUsd, 5_000, currency, fx), at70: priceFloor(costMicroUsd, 7_000, currency, fx) };
}

/** Whether a price reaches the margin, compared exactly (no division, no float). */
export function meetsMargin(price: Money, costMicroUsd: MicroUsd, marginBasisPoints: number, fx?: FxRate): boolean {
  const margin = checkMargin(marginBasisPoints);
  const priceMicro = price.currency === "USD" ? usdToMicroUsd(price) : pkrToUsdMicro(price, requiredFx(fx, "A PKR price"));
  if (priceMicro <= 0n) return false;
  return (priceMicro - costMicroUsd) * 10_000n >= margin * priceMicro;
}

// ---------------------------------------------------------------------------
// The statement's inputs
// ---------------------------------------------------------------------------

const microUsdValue = z.union([z.number().int(), z.bigint()]);
const moneyText = z.object({ amount: z.string(), currency: z.enum(["PKR", "USD"]) }).strict();

export const runtimeCostsSchema = z
  .object({
    /** Workers, Durable Objects and their storage. */
    workerMicroUsd: microUsdValue,
    /** Workflows, Queues and Cron Triggers. */
    workflowMicroUsd: microUsdValue,
    /**
     * The step 31 privacy filter Container, its own line. 0 means NOT MEASURED:
     * the Container does not exist yet. Only a nonzero value from a real
     * Container bill counts as measured.
     */
    privacyFilterMicroUsd: microUsdValue.default(0),
  })
  .strict();

export const platformCostsSchema = z
  .object({
    /** Shared platform cost (Neon, base Cloudflare, AI Gateway, observability), split by calls. */
    sharedMicroUsd: microUsdValue.default(0),
    /** Each worker's own monthly cost, keyed by worker id, split over the customers it served. */
    byWorkerMicroUsd: z.record(z.string(), microUsdValue).default({}),
  })
  .strict();

export const customerBillingSchema = z
  .object({
    companyId: z.string().min(1),
    /** The agreed monthly fee. A free pilot is "0.00", written down, never omitted. */
    monthlyFee: moneyText,
  })
  .strict();

export const contributionInputSchema = z
  .object({
    month: z.string().regex(/^\d{4}-\d{2}$/, "A month is yyyy-mm."),
    rows: z.array(usageRowSchema),
    customers: z.array(customerBillingSchema),
    /** What one hour of the reviewer's time costs (the accountant who signs the close). */
    reviewerHourlyCost: moneyText,
    runtime: runtimeCostsSchema,
    platform: platformCostsSchema.default({ sharedMicroUsd: 0, byWorkerMicroUsd: {} }),
    fx: fxRateSchema.optional(),
  })
  .strict();

export type ContributionInput = z.input<typeof contributionInputSchema>;

// ---------------------------------------------------------------------------
// The statement's output
// ---------------------------------------------------------------------------

export type RuntimeLine = { microUsd: MicroUsd; measured: boolean };

export type RuntimeLines = {
  worker: MicroUsd;
  workflow: MicroUsd;
  /** The step 31 privacy filter Container, its own line. */
  privacyFilter: RuntimeLine;
};

export type ContributionStatement = {
  /** An anonymous label ("customer-1", "worker-1"): never a name or a company id. */
  label: string;
  calls: number;
  jobs: number;
  /** Per currency. For a worker this is an allocation of the customer's fee, not separate revenue. */
  revenue: Money[];
  revenueIsAllocation: boolean;
  modelCostMicroUsd: MicroUsd;
  runtime: RuntimeLines;
  review: { microMinutes: bigint; minutes: string; costMicroUsd: MicroUsd };
  directCostMicroUsd: MicroUsd;
  contributionI: Contribution;
  workerCostMicroUsd: MicroUsd;
  platformCostMicroUsd: MicroUsd;
  contributionII: Contribution;
};

export type StatementTotals = {
  calls: number;
  jobs: number;
  revenue: Money[];
  modelCostMicroUsd: MicroUsd;
  runtime: RuntimeLines;
  review: { microMinutes: bigint; minutes: string; costMicroUsd: MicroUsd };
  directCostMicroUsd: MicroUsd;
  contributionI: Contribution;
  workerCostMicroUsd: MicroUsd;
  platformCostMicroUsd: MicroUsd;
  contributionII: Contribution;
  /**
   * What a per-statement view cannot hold: fees of customers with no calls (so
   * no worker earned them), and month costs with no calls to split them over.
   */
  unallocated: { revenue: Money[]; runtimeMicroUsd: MicroUsd; platformMicroUsd: MicroUsd; workerCostMicroUsd: MicroUsd };
};

export type MonthlyStatement = {
  month: string;
  customers: ContributionStatement[];
  workers: ContributionStatement[];
  totals: StatementTotals;
  /** Printed with the statement, so an allocation is never mistaken for a measurement. */
  allocation: Record<string, string>;
  fx?: FxRate;
};

// ---------------------------------------------------------------------------
// Allocation: exact, and every part sums to the whole
// ---------------------------------------------------------------------------

/**
 * Splits a total by weights with no micro-USD lost: each part is the exact
 * share rounded down, then the remainder goes one by one to the largest
 * remainders (ties by index). All weights must be non-negative.
 */
export function allocateExact(total: bigint, weights: bigint[]): bigint[] {
  if (weights.some((weight) => weight < 0n)) throw new ReportError("Allocation weights cannot be negative.");
  const sum = weights.reduce((left, right) => left + right, 0n);
  if (sum === 0n) return weights.map(() => 0n);
  const negative = total < 0n;
  const absolute = negative ? -total : total;
  const parts = weights.map((weight) => (absolute * weight) / sum);
  let left = absolute - parts.reduce((a, b) => a + b, 0n);
  const order = weights
    .map((weight, index) => ({ index, remainder: (absolute * weight) % sum }))
    .sort((leftRow, rightRow) => (leftRow.remainder === rightRow.remainder ? leftRow.index - rightRow.index : leftRow.remainder > rightRow.remainder ? -1 : 1));
  for (const { index } of order) {
    if (left === 0n) break;
    parts[index] = parts[index]! + 1n;
    left -= 1n;
  }
  return parts.map((part) => (negative ? -part : part));
}

// ---------------------------------------------------------------------------
// Building the statement
// ---------------------------------------------------------------------------

const UNASSIGNED_WORKER = "unassigned";

type Bucket = { calls: bigint; jobs: Set<string>; modelCost: MicroUsd; reviewMicroMinutes: bigint };

function emptyBucket(): Bucket {
  return { calls: 0n, jobs: new Set(), modelCost: 0n, reviewMicroMinutes: 0n };
}

function addToBucket(bucket: Bucket, row: UsageRow): void {
  bucket.calls += 1n;
  bucket.jobs.add(row.jobId);
  bucket.modelCost += microUsd(row.costMicroUsd);
  bucket.reviewMicroMinutes += minutesToMicroMinutes(row.reviewMinutes);
}

function runtimeLines(runtime: { worker: MicroUsd; workflow: MicroUsd; privacyFilter: MicroUsd }): RuntimeLines {
  return {
    worker: runtime.worker,
    workflow: runtime.workflow,
    privacyFilter: { microUsd: runtime.privacyFilter, measured: runtime.privacyFilter !== 0n },
  };
}

function statementOf(input: {
  label: string;
  bucket: Bucket;
  revenue: Money[];
  revenueIsAllocation: boolean;
  runtime: RuntimeLines;
  reviewCost: MicroUsd;
  workerCost: MicroUsd;
  platformCost: MicroUsd;
  fx?: FxRate;
}): ContributionStatement {
  const { bucket } = input;
  const direct = bucket.modelCost + input.runtime.worker + input.runtime.workflow + input.runtime.privacyFilter.microUsd + input.reviewCost;
  return {
    label: input.label,
    calls: Number(bucket.calls),
    jobs: bucket.jobs.size,
    revenue: input.revenue,
    revenueIsAllocation: input.revenueIsAllocation,
    modelCostMicroUsd: bucket.modelCost,
    runtime: input.runtime,
    review: { microMinutes: bucket.reviewMicroMinutes, minutes: formatMicroMinutes(bucket.reviewMicroMinutes), costMicroUsd: input.reviewCost },
    directCostMicroUsd: direct,
    contributionI: contributionOf(input.revenue, direct, input.fx),
    workerCostMicroUsd: input.workerCost,
    platformCostMicroUsd: input.platformCost,
    contributionII: contributionOf(input.revenue, direct + input.workerCost + input.platformCost, input.fx),
  };
}

export function buildContributionStatement(input: ContributionInput): MonthlyStatement {
  const parsed = contributionInputSchema.parse(input);
  const fx = parsed.fx;
  const rows = parsed.rows;

  const billing = new Map<string, Money>();
  for (const customer of parsed.customers) {
    if (billing.has(customer.companyId)) throw new ReportError("Two billing rows for one company: keep one.");
    billing.set(customer.companyId, money(customer.monthlyFee.amount, customer.monthlyFee.currency));
  }
  for (const row of rows) {
    if (!billing.has(row.companyId)) {
      throw new ReportError("A usage row belongs to a company with no billing row: add it (a fee of 0.00 is allowed), never guess its revenue.");
    }
  }

  const reviewer = money(parsed.reviewerHourlyCost.amount, parsed.reviewerHourlyCost.currency);
  const reviewerMicroUsdPerHour = reviewer.currency === "USD" ? usdToMicroUsd(reviewer) : pkrToUsdMicro(reviewer, requiredFx(fx, "A PKR reviewer cost"));
  const runtime = {
    worker: microUsd(parsed.runtime.workerMicroUsd),
    workflow: microUsd(parsed.runtime.workflowMicroUsd),
    privacyFilter: microUsd(parsed.runtime.privacyFilterMicroUsd),
  };
  const platform = {
    shared: microUsd(parsed.platform.sharedMicroUsd),
    byWorker: new Map(Object.entries(parsed.platform.byWorkerMicroUsd).map(([key, value]) => [key, microUsd(value)] as const)),
  };

  const companyIds = [...billing.keys()].sort();
  const customerBuckets = new Map(companyIds.map((id) => [id, emptyBucket()] as const));
  const workerBuckets = new Map<string, Bucket>();
  const workerCustomerCalls = new Map<string, Map<string, bigint>>();

  for (const row of rows) {
    addToBucket(customerBuckets.get(row.companyId)!, row);
    const workerKey = row.workerId ?? UNASSIGNED_WORKER;
    const bucket = workerBuckets.get(workerKey) ?? emptyBucket();
    addToBucket(bucket, row);
    workerBuckets.set(workerKey, bucket);
    const perCustomer = workerCustomerCalls.get(workerKey) ?? new Map<string, bigint>();
    perCustomer.set(row.companyId, (perCustomer.get(row.companyId) ?? 0n) + 1n);
    workerCustomerCalls.set(workerKey, perCustomer);
  }

  const workerKeys = [...workerBuckets.keys()].sort((left, right) =>
    left === UNASSIGNED_WORKER ? 1 : right === UNASSIGNED_WORKER ? -1 : left < right ? -1 : 1,
  );

  const totalCalls = BigInt(rows.length);
  const customerWeights = companyIds.map((id) => customerBuckets.get(id)!.calls);
  const workerWeights = workerKeys.map((key) => workerBuckets.get(key)!.calls);

  const totalReviewMicroMinutes = rows.reduce((sum, row) => sum + minutesToMicroMinutes(row.reviewMinutes), 0n);
  const totalReviewCost = reviewCostMicroUsd(totalReviewMicroMinutes, reviewerMicroUsdPerHour);

  const customerReview = allocateExact(totalReviewCost, companyIds.map((id) => customerBuckets.get(id)!.reviewMicroMinutes));
  const workerReview = allocateExact(totalReviewCost, workerKeys.map((key) => workerBuckets.get(key)!.reviewMicroMinutes));
  const customerRuntime = {
    worker: allocateExact(runtime.worker, customerWeights),
    workflow: allocateExact(runtime.workflow, customerWeights),
    privacyFilter: allocateExact(runtime.privacyFilter, customerWeights),
  };
  const workerRuntime = {
    worker: allocateExact(runtime.worker, workerWeights),
    workflow: allocateExact(runtime.workflow, workerWeights),
    privacyFilter: allocateExact(runtime.privacyFilter, workerWeights),
  };
  const customerPlatform = allocateExact(platform.shared, customerWeights);
  const workerPlatform = allocateExact(platform.shared, workerWeights);

  // A worker's own cost is split over the customers it served, by its calls on each.
  const customerWorkerCost = companyIds.map(() => 0n);
  for (const workerKey of workerKeys) {
    const cost = platform.byWorker.get(workerKey) ?? 0n;
    if (cost === 0n) continue;
    const perCustomer = workerCustomerCalls.get(workerKey) ?? new Map<string, bigint>();
    const parts = allocateExact(cost, companyIds.map((id) => perCustomer.get(id) ?? 0n));
    parts.forEach((part, index) => {
      customerWorkerCost[index] = customerWorkerCost[index]! + part;
    });
  }

  const customers: ContributionStatement[] = companyIds.map((companyId, index) =>
    statementOf({
      label: `customer-${index + 1}`,
      bucket: customerBuckets.get(companyId)!,
      revenue: [billing.get(companyId)!],
      revenueIsAllocation: false,
      runtime: {
        worker: customerRuntime.worker[index]!,
        workflow: customerRuntime.workflow[index]!,
        privacyFilter: { microUsd: customerRuntime.privacyFilter[index]!, measured: customerRuntime.privacyFilter[index]! !== 0n },
      },
      reviewCost: customerReview[index]!,
      workerCost: customerWorkerCost[index]!,
      platformCost: customerPlatform[index]!,
      fx,
    }),
  );

  // A worker's revenue is an allocation of each customer's fee by that customer's calls on the worker.
  const workerRevenue = new Map(workerKeys.map((key) => [key, [] as Money[]] as const));
  for (const [companyIndex, companyId] of companyIds.entries()) {
    const fee = billing.get(companyId)!;
    const calls = customerWeights[companyIndex]!;
    if (calls === 0n) continue;
    const parts = allocateExact(fee.amountMinor, workerKeys.map((key) => workerCustomerCalls.get(key)?.get(companyId) ?? 0n));
    workerKeys.forEach((key, index) => {
      if (parts[index] === 0n) return;
      workerRevenue.get(key)!.push({ amountMinor: parts[index]!, currency: fee.currency });
    });
  }

  const workers: ContributionStatement[] = workerKeys.map((workerKey, index) =>
    statementOf({
      label: workerKey === UNASSIGNED_WORKER ? "unassigned work" : `worker-${index + 1}`,
      bucket: workerBuckets.get(workerKey)!,
      revenue: sumByCurrency(workerRevenue.get(workerKey)!),
      revenueIsAllocation: true,
      runtime: {
        worker: workerRuntime.worker[index]!,
        workflow: workerRuntime.workflow[index]!,
        privacyFilter: { microUsd: workerRuntime.privacyFilter[index]!, measured: workerRuntime.privacyFilter[index]! !== 0n },
      },
      reviewCost: workerReview[index]!,
      workerCost: platform.byWorker.get(workerKey) ?? 0n,
      platformCost: workerPlatform[index]!,
      fx,
    }),
  );

  const totalRevenue = sumByCurrency(companyIds.map((id) => billing.get(id)!));
  const totalModelCost = rows.reduce((sum, row) => sum + microUsd(row.costMicroUsd), 0n);
  const directCost = totalModelCost + runtime.worker + runtime.workflow + runtime.privacyFilter + totalReviewCost;
  const workerCostTotal = [...platform.byWorker.values()].reduce((sum, cost) => sum + cost, 0n);

  const unallocatedWorkerCost = [...platform.byWorker.entries()]
    .filter(([key]) => !workerKeys.includes(key))
    .reduce((sum, [, cost]) => sum + cost, 0n);
  const unallocatedRevenue = sumByCurrency(companyIds.filter((id) => customerBuckets.get(id)!.calls === 0n).map((id) => billing.get(id)!));
  const nothingToSplit = totalCalls === 0n;

  const totals: StatementTotals = {
    calls: rows.length,
    jobs: new Set(rows.map((row) => row.jobId)).size,
    revenue: totalRevenue,
    modelCostMicroUsd: totalModelCost,
    runtime: runtimeLines(runtime),
    review: { microMinutes: totalReviewMicroMinutes, minutes: formatMicroMinutes(totalReviewMicroMinutes), costMicroUsd: totalReviewCost },
    directCostMicroUsd: directCost,
    contributionI: contributionOf(totalRevenue, directCost, fx),
    workerCostMicroUsd: workerCostTotal,
    platformCostMicroUsd: platform.shared,
    contributionII: contributionOf(totalRevenue, directCost + workerCostTotal + platform.shared, fx),
    unallocated: {
      revenue: unallocatedRevenue,
      runtimeMicroUsd: nothingToSplit ? runtime.worker + runtime.workflow + runtime.privacyFilter : 0n,
      platformMicroUsd: nothingToSplit ? platform.shared : 0n,
      workerCostMicroUsd: unallocatedWorkerCost,
    },
  };

  return {
    month: parsed.month,
    customers,
    workers,
    totals,
    allocation: {
      calls: "Model calls (usage rows) are the weight for every split: runtime, shared platform cost, and the customer side of a worker's cost.",
      review: "The month's review cost is computed once from all review micro-minutes, then split by each statement's micro-minutes, so the parts sum to the whole.",
      revenue: "A worker's revenue is each customer's fee split by that customer's calls on the worker. A customer with no calls allocates no revenue, and it is listed as unallocated.",
      workerCost: "Each worker's own monthly cost is split over the customers it served by its calls on each.",
    },
    ...(fx === undefined ? {} : { fx }),
  };
}

// ---------------------------------------------------------------------------
// Printing: anonymized, aggregate only
// ---------------------------------------------------------------------------

function statementLines(statement: ContributionStatement, fx?: FxRate): string[] {
  const lines = [
    `${statement.label}: ${statement.calls} calls, ${statement.jobs} jobs${statement.revenueIsAllocation ? " (revenue allocated)" : ""}`,
    `  revenue          ${statement.revenue.length === 0 ? "none" : statement.revenue.map((amount) => formatMoney(amount)).join(" + ")}`,
    `  model            ${formatMicroUsd(statement.modelCostMicroUsd)}`,
    `  runtime worker   ${formatMicroUsd(statement.runtime.worker)}`,
    `  runtime workflow ${formatMicroUsd(statement.runtime.workflow)}`,
    `  runtime privacy  ${statement.runtime.privacyFilter.measured ? formatMicroUsd(statement.runtime.privacyFilter.microUsd) : "not measured (step 31 Container)"}`,
    `  review           ${statement.review.minutes} min -> ${formatMicroUsd(statement.review.costMicroUsd)}`,
    `  Contribution I   ${formatContribution(statement.contributionI, fx)}`,
    `  worker cost      ${formatMicroUsd(statement.workerCostMicroUsd)}`,
    `  platform         ${formatMicroUsd(statement.platformCostMicroUsd)}`,
    `  Contribution II  ${formatContribution(statement.contributionII, fx)}`,
  ];
  return lines;
}

/** The whole statement as text: no customer name, no company id, aggregate totals. */
export function formatContributionStatement(statement: MonthlyStatement): string {
  const lines = [
    `Contribution statement, ${statement.month}`,
    "Costs are positive USD micro-USD (1 USD = 1,000,000) unless a line says otherwise; contributions are signed and each currency stays on its own line.",
    "",
    "Customers",
  ];
  for (const customer of statement.customers) lines.push(...statementLines(customer, statement.fx), "");
  lines.push("Workers");
  for (const worker of statement.workers) lines.push(...statementLines(worker, statement.fx), "");

  const totals = statement.totals;
  lines.push(
    "Totals",
    `  revenue          ${totals.revenue.length === 0 ? "none" : totals.revenue.map((amount) => formatMoney(amount)).join(" + ")}`,
    `  model            ${formatMicroUsd(totals.modelCostMicroUsd)}`,
    `  runtime worker   ${formatMicroUsd(totals.runtime.worker)}`,
    `  runtime workflow ${formatMicroUsd(totals.runtime.workflow)}`,
    `  runtime privacy  ${totals.runtime.privacyFilter.measured ? formatMicroUsd(totals.runtime.privacyFilter.microUsd) : "not measured (step 31 Container)"}`,
    `  review           ${totals.review.minutes} min -> ${formatMicroUsd(totals.review.costMicroUsd)}`,
    `  Contribution I   ${formatContribution(totals.contributionI, statement.fx)}`,
    `  worker cost      ${formatMicroUsd(totals.workerCostMicroUsd)}`,
    `  platform         ${formatMicroUsd(totals.platformCostMicroUsd)}`,
    `  Contribution II  ${formatContribution(totals.contributionII, statement.fx)}`,
    `  unallocated      revenue ${totals.unallocated.revenue.map((amount) => formatMoney(amount)).join(" + ") || "none"}; runtime ${formatMicroUsd(totals.unallocated.runtimeMicroUsd)}; platform ${formatMicroUsd(totals.unallocated.platformMicroUsd)}; worker cost ${formatMicroUsd(totals.unallocated.workerCostMicroUsd)}`,
    "",
    "How figures are attributed:",
  );
  for (const note of Object.values(statement.allocation)) lines.push(`- ${note}`);
  return lines.join("\n");
}
