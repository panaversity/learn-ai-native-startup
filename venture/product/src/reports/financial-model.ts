// Step 49: the twelve-month financial model, the three scenarios, break-even,
// runway and the cap table.
//
// The step names `venture/product/reports/financial-model.ts`. This repo keeps
// its reports in `src/reports/` (beside `contribution.ts` and
// `reconciliation.ts`), so the typecheck and the tests cover the model here.
//
// Everything is a pure function over parsed input. Money is exact integer
// micro-USD (bigint, 1 USD = 1,000,000), exactly as in step 36's contribution
// statement; a float never touches a money line. A price in PKR is converted
// only at an explicit FX rate the founder supplied, and two currencies are
// never added without one.
//
// Every number in the model is an assumption that carries a label
// ("measured" or "assumed") and a source string. The model refuses an
// assumption with no label or no source: an unlabelled number is a guess
// wearing a suit.

import { z } from "zod";
import { type Currency, formatMoney, type Money, money } from "../core/money.js";
import {
  ceilDiv,
  decimalFraction,
  type Fraction,
  fxRateSchema,
  type FxRate,
  MICRO_USD_PER_CENT,
  MICRO_USD_PER_USD,
  type MicroUsd,
  type MonthlyStatement,
  pkrToUsdMicro,
  reduceFraction,
  roundFraction,
} from "./contribution.js";

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** A model input or calculation that cannot be trusted; named so a test can see it. */
export class FinanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FinanceError";
  }
}

/** An assumption with no label, or no source. The model refuses it. */
export class AssumptionError extends FinanceError {
  constructor(message: string) {
    super(message);
    this.name = "AssumptionError";
  }
}

// ---------------------------------------------------------------------------
// Assumptions: measured or assumed, and where the number came from
// ---------------------------------------------------------------------------

export type AssumptionLabel = "measured" | "assumed";

/**
 * A label is not optional. `z.custom` (not `z.enum`) so a missing label gets
 * this sentence instead of a generic type error.
 */
export const assumptionLabelSchema = z.custom<AssumptionLabel>(
  (value) => value === "measured" || value === "assumed",
  'Every assumption needs a label: "measured" or "assumed".',
);

/** A source is not optional either: "a bill dated ...", "the founder's hypothesis". */
export const assumptionSourceSchema = z.custom<string>(
  (value) => typeof value === "string" && value.trim().length > 0,
  "Every assumption needs a source: where the number came from, in words.",
);

/** A whole number of something (customers, shops) and its label. */
export const labelledCountSchema = z
  .object({
    value: z.number().int().min(0),
    label: assumptionLabelSchema,
    source: assumptionSourceSchema,
  })
  .strict();
export type LabelledCount = z.infer<typeof labelledCountSchema>;

/** A share or a multiplier as exact decimal text ("0.02", "1.15"), and its label. */
export const labelledNumberSchema = z
  .object({
    value: z.string().regex(/^\d+(\.\d+)?$/, "A number is positive decimal text, for example \"0.02\"."),
    label: assumptionLabelSchema,
    source: assumptionSourceSchema,
  })
  .strict();
export type LabelledNumber = z.infer<typeof labelledNumberSchema>;

/** An amount in a currency's minor unit (paisa or cents), at most two decimals. */
export const labelledMoneySchema = z
  .object({
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "An amount is positive decimal text with at most two decimals."),
    currency: z.enum(["PKR", "USD"]),
    label: assumptionLabelSchema,
    source: assumptionSourceSchema,
  })
  .strict();
export type LabelledMoney = z.infer<typeof labelledMoneySchema>;

/** An exact USD amount with up to six decimals: the unit a cost statement is measured in. */
export const labelledUsdSchema = z
  .object({
    amount: z.string().regex(/^\d+(\.\d{1,6})?$/, "A USD amount is positive decimal text with at most six decimals."),
    label: assumptionLabelSchema,
    source: assumptionSourceSchema,
  })
  .strict();
export type LabelledUsd = z.infer<typeof labelledUsdSchema>;

/** Twelve monthly counts (new shops each month), and their label. */
export const labelledSeriesSchema = z
  .object({
    values: z.array(z.number().int().min(0)).length(12),
    label: assumptionLabelSchema,
    source: assumptionSourceSchema,
  })
  .strict();
export type LabelledSeries = z.infer<typeof labelledSeriesSchema>;

/** One assumption as the model prints it: the field, the value, the label and the source. */
export type AssumptionRecord = { field: string; value: string; label: AssumptionLabel; source: string };

function moneyOf(amount: LabelledMoney): Money {
  return money(amount.amount, amount.currency);
}

function fractionOf(text: string): Fraction {
  return decimalFraction(text);
}

/** "65" -> 65/100 of the company. */
function shareOfPercentText(text: string): Fraction {
  const percent = decimalFraction(text);
  return reduceFraction({ numerator: percent.numerator, denominator: percent.denominator * 100n });
}

/** A labelled USD amount as exact micro-USD. */
export function usdAssumptionMicroUsd(amount: LabelledUsd): MicroUsd {
  const exact = decimalFraction(amount.amount);
  return roundFraction({ numerator: exact.numerator * MICRO_USD_PER_USD, denominator: exact.denominator });
}

/** A Money in exact micro-USD; PKR only at the founder's explicit rate. */
function microUsdOfMoney(amount: Money, fx: FxRate | undefined, forWhat: string): MicroUsd {
  if (amount.currency === "USD") return amount.amountMinor * MICRO_USD_PER_CENT;
  if (fx === undefined) {
    throw new FinanceError(`${forWhat} is in PKR and needs an explicit FX rate (fx): two currencies are never mixed without one.`);
  }
  return pkrToUsdMicro(amount, fx);
}

/** A per-unit Money times a count, converted once: no per-unit rounding drift. */
function microUsdTimes(amount: Money, times: number, fx: FxRate | undefined, forWhat: string): MicroUsd {
  if (!Number.isSafeInteger(times) || times < 0) throw new FinanceError(`${forWhat}: a count must be a whole number >= 0, got ${times}.`);
  return microUsdOfMoney({ amountMinor: amount.amountMinor * BigInt(times), currency: amount.currency }, fx, forWhat);
}

/** A Money scaled by an exact fraction, rounded to the minor unit (halves away from zero). */
export function scaleMoney(amount: Money, factor: Fraction): Money {
  return { amountMinor: roundFraction({ numerator: amount.amountMinor * factor.numerator, denominator: factor.denominator }), currency: amount.currency };
}

// ---------------------------------------------------------------------------
// The two guarded divisions: null, never Infinity or NaN
// ---------------------------------------------------------------------------

/**
 * Break-even volume: fixed costs / contribution per unit, rounded up because
 * half a shop does not pay a bill. `null` when one unit contributes nothing or
 * less (the divisor is zero or negative): no volume breaks even then.
 */
export function breakEvenUnits(fixedCosts: MicroUsd, contributionPerUnit: MicroUsd): bigint | null {
  if (contributionPerUnit <= 0n) return null;
  if (fixedCosts <= 0n) return 0n;
  return ceilDiv(fixedCosts, contributionPerUnit);
}

/**
 * Runway in whole months: cash / monthly net burn, floored (a part month is
 * not a month you can pay for). `null` when the burn is zero or negative
 * (the company is not burning, so the money does not run out) and 0 when
 * there is no cash left. Integer division, so no Infinity and no NaN.
 */
export function runwayMonths(cash: MicroUsd, monthlyNetBurn: MicroUsd): bigint | null {
  if (monthlyNetBurn <= 0n) return null;
  if (cash <= 0n) return 0n;
  return cash / monthlyNetBurn;
}

// ---------------------------------------------------------------------------
// The twelve-month model's input
// ---------------------------------------------------------------------------

export const routeNames = ["services", "recurring", "training"] as const;
export type RouteName = (typeof routeNames)[number];

export const monthlyModelInputSchema = z
  .object({
    /** The first month, as yyyy-mm. The model runs twelve months from it. */
    startMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "A month is yyyy-mm."),
    /** Cash in the bank at the start of month 1. */
    openingCash: labelledMoneySchema,
    /** Paying shops at the start of month 1. */
    openingCustomers: labelledCountSchema,
    /** New paying shops each month, before a scenario's multiplier. */
    newCustomersPerMonth: labelledSeriesSchema,
    /** The share of shops that leave each month, as exact decimal text ("0.02"). */
    monthlyChurn: labelledNumberSchema,
    routes: z
      .object({
        /** One-off work charged when a shop joins (setup, cleanup): pays soonest. */
        services: z.object({ perNewCustomer: labelledMoneySchema }).strict(),
        /** The monthly fee per shop: builds as shops stay. */
        recurring: z.object({ perCustomerPerMonth: labelledMoneySchema }).strict(),
        /** Enablement, offered from a stated month: pays after deployments exist. */
        training: z
          .object({
            perCustomerPerMonth: labelledMoneySchema,
            startsAtMonth: z.number().int().min(1).max(12),
          })
          .strict(),
      })
      .strict(),
    /**
     * The direct cost of one shop-month (model calls, runtime and the review),
     * taken from a contribution statement. Up to six decimals, because a
     * statement is exact in micro-USD.
     */
    directCostPerCustomerMonth: labelledUsdSchema,
    fixedCosts: z
      .object({
        /** The founders' own pay. */
        founders: labelledMoneySchema,
        /** The accountant's retainer for rules and signing, apart from per-close review. */
        expertReview: labelledMoneySchema,
        /** Cloudflare, Neon and the rest. */
        hosting: labelledMoneySchema,
        /** Tools, subscriptions and the phone. */
        tools: labelledMoneySchema,
      })
      .strict(),
    /** PKR per USD, with its source; needed for any PKR amount. */
    fx: fxRateSchema.optional(),
  })
  .strict();

export type MonthlyModelInput = z.input<typeof monthlyModelInputSchema>;
type ParsedModelInput = z.output<typeof monthlyModelInputSchema>;

/** Parses, and turns a missing label or source into a sentence a founder can read. */
function parseInput<T>(schema: z.ZodType<T>, input: unknown, what: string): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const assumptionIssue = result.error.issues.find((issue) => {
    const last = issue.path[issue.path.length - 1];
    return last === "label" || last === "source";
  });
  if (assumptionIssue !== undefined) {
    throw new AssumptionError(`${what}: ${assumptionIssue.message} (at ${assumptionIssue.path.join(".") || "the input"})`);
  }
  const detail = result.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
  throw new FinanceError(`${what} is not valid: ${detail}`);
}

/** Every assumption in the input, in the order the model uses it. */
export function collectAssumptions(input: ParsedModelInput): AssumptionRecord[] {
  const records: AssumptionRecord[] = [];
  const addMoney = (field: string, amount: LabelledMoney) =>
    records.push({ field, value: `${amount.amount} ${amount.currency}`, label: amount.label, source: amount.source });
  const addNumber = (field: string, number: LabelledNumber) =>
    records.push({ field, value: number.value, label: number.label, source: number.source });

  addMoney("openingCash", input.openingCash);
  records.push({ field: "openingCustomers", value: String(input.openingCustomers.value), label: input.openingCustomers.label, source: input.openingCustomers.source });
  records.push({
    field: "newCustomersPerMonth",
    value: input.newCustomersPerMonth.values.join(", "),
    label: input.newCustomersPerMonth.label,
    source: input.newCustomersPerMonth.source,
  });
  addNumber("monthlyChurn", input.monthlyChurn);
  addMoney("routes.services.perNewCustomer", input.routes.services.perNewCustomer);
  addMoney("routes.recurring.perCustomerPerMonth", input.routes.recurring.perCustomerPerMonth);
  addMoney("routes.training.perCustomerPerMonth", input.routes.training.perCustomerPerMonth);
  addNumber("routes.training.startsAtMonth", {
    value: String(input.routes.training.startsAtMonth),
    label: "assumed",
    source: "the founder's choice of when enablement starts; a model month, not a measurement",
  });
  records.push({
    field: "directCostPerCustomerMonth",
    value: `${input.directCostPerCustomerMonth.amount} USD`,
    label: input.directCostPerCustomerMonth.label,
    source: input.directCostPerCustomerMonth.source,
  });
  addMoney("fixedCosts.founders", input.fixedCosts.founders);
  addMoney("fixedCosts.expertReview", input.fixedCosts.expertReview);
  addMoney("fixedCosts.hosting", input.fixedCosts.hosting);
  addMoney("fixedCosts.tools", input.fixedCosts.tools);
  if (input.fx !== undefined) {
    records.push({ field: "fx.pkrPerUsd", value: input.fx.pkrPerUsd, label: "assumed", source: input.fx.source });
  }
  return records;
}

// ---------------------------------------------------------------------------
// The twelve-month model's output
// ---------------------------------------------------------------------------

export type RouteRevenue = {
  servicesMicroUsd: MicroUsd;
  recurringMicroUsd: MicroUsd;
  trainingMicroUsd: MicroUsd;
  totalMicroUsd: MicroUsd;
};

export type FixedCosts = {
  foundersMicroUsd: MicroUsd;
  expertReviewMicroUsd: MicroUsd;
  hostingMicroUsd: MicroUsd;
  toolsMicroUsd: MicroUsd;
  totalMicroUsd: MicroUsd;
};

export type ModelMonth = {
  month: string;
  monthNumber: number;
  customersStart: number;
  newCustomers: number;
  churnedCustomers: number;
  customersEnd: number;
  /** Revenue by the three earning routes, each in exact micro-USD. */
  revenue: RouteRevenue;
  directCostMicroUsd: MicroUsd;
  /** Revenue minus direct cost: the contribution statement's Contribution I. */
  contributionMicroUsd: MicroUsd;
  fixedCosts: FixedCosts;
  /** Contribution minus fixed costs: the month's net, before tax and financing. */
  netMicroUsd: MicroUsd;
  cashStartMicroUsd: MicroUsd;
  cashEndMicroUsd: MicroUsd;
};

export type MonthlyModel = {
  startMonth: string;
  months: ModelMonth[];
  totals: {
    revenue: RouteRevenue;
    directCostMicroUsd: MicroUsd;
    contributionMicroUsd: MicroUsd;
    fixedCosts: FixedCosts;
    netMicroUsd: MicroUsd;
  };
  /** The first month whose contribution covers its fixed costs, or null if none does. */
  breakEvenMonth: string | null;
  /** The first month whose cash at month end is below zero, or null. */
  cashOutMonth: string | null;
  endingCashMicroUsd: MicroUsd;
  assumptions: AssumptionRecord[];
};

type Prepared = {
  startMonth: string;
  openingCashMicroUsd: MicroUsd;
  openingCustomers: number;
  newCustomers: number[];
  churn: Fraction;
  servicesPerNew: Money;
  recurringPerCustomer: Money;
  trainingPerCustomer: Money;
  trainingStartsAtMonth: number;
  directCostMicroUsd: MicroUsd;
  fixed: { founders: Money; expertReview: Money; hosting: Money; tools: Money };
  fx: FxRate | undefined;
  assumptions: AssumptionRecord[];
};

function prepare(parsed: ParsedModelInput): Prepared {
  const fx = parsed.fx;
  const churn = fractionOf(parsed.monthlyChurn.value);
  if (churn.numerator > churn.denominator) throw new FinanceError(`Monthly churn cannot be over 1 (100%), got ${parsed.monthlyChurn.value}.`);
  return {
    startMonth: parsed.startMonth,
    openingCashMicroUsd: microUsdOfMoney(moneyOf(parsed.openingCash), fx, "Opening cash"),
    openingCustomers: parsed.openingCustomers.value,
    newCustomers: [...parsed.newCustomersPerMonth.values],
    churn,
    servicesPerNew: moneyOf(parsed.routes.services.perNewCustomer),
    recurringPerCustomer: moneyOf(parsed.routes.recurring.perCustomerPerMonth),
    trainingPerCustomer: moneyOf(parsed.routes.training.perCustomerPerMonth),
    trainingStartsAtMonth: parsed.routes.training.startsAtMonth,
    directCostMicroUsd: usdAssumptionMicroUsd(parsed.directCostPerCustomerMonth),
    fixed: {
      founders: moneyOf(parsed.fixedCosts.founders),
      expertReview: moneyOf(parsed.fixedCosts.expertReview),
      hosting: moneyOf(parsed.fixedCosts.hosting),
      tools: moneyOf(parsed.fixedCosts.tools),
    },
    fx,
    assumptions: collectAssumptions(parsed),
  };
}

function monthLabel(startMonth: string, offset: number): string {
  const [yearText, monthText] = startMonth.split("-");
  const zeroBased = Number(monthText) - 1 + offset;
  const year = Number(yearText) + Math.floor(zeroBased / 12);
  const month = (zeroBased % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

function emptyRevenue(): RouteRevenue {
  return { servicesMicroUsd: 0n, recurringMicroUsd: 0n, trainingMicroUsd: 0n, totalMicroUsd: 0n };
}

function addRevenue(total: RouteRevenue, month: RouteRevenue): void {
  total.servicesMicroUsd += month.servicesMicroUsd;
  total.recurringMicroUsd += month.recurringMicroUsd;
  total.trainingMicroUsd += month.trainingMicroUsd;
  total.totalMicroUsd += month.totalMicroUsd;
}

/** Runs twelve months from a prepared input: the one place the arithmetic lives. */
function runModel(prepared: Prepared): MonthlyModel {
  const fixed: FixedCosts = {
    foundersMicroUsd: microUsdOfMoney(prepared.fixed.founders, prepared.fx, "Founders' pay"),
    expertReviewMicroUsd: microUsdOfMoney(prepared.fixed.expertReview, prepared.fx, "The expert's retainer"),
    hostingMicroUsd: microUsdOfMoney(prepared.fixed.hosting, prepared.fx, "Hosting"),
    toolsMicroUsd: microUsdOfMoney(prepared.fixed.tools, prepared.fx, "Tools"),
    totalMicroUsd: 0n,
  };
  fixed.totalMicroUsd = fixed.foundersMicroUsd + fixed.expertReviewMicroUsd + fixed.hostingMicroUsd + fixed.toolsMicroUsd;

  const months: ModelMonth[] = [];
  const totalsRevenue = emptyRevenue();
  let totalDirect = 0n;
  let totalContribution = 0n;
  let totalNet = 0n;
  let cash = prepared.openingCashMicroUsd;
  let customers = prepared.openingCustomers;
  let breakEvenMonth: string | null = null;
  let cashOutMonth: string | null = null;

  for (let index = 0; index < 12; index += 1) {
    const monthNumber = index + 1;
    const month = monthLabel(prepared.startMonth, index);
    const customersStart = customers;
    const newCustomers = prepared.newCustomers[index] ?? 0;
    const churned = Number(roundFraction({ numerator: BigInt(customersStart) * prepared.churn.numerator, denominator: prepared.churn.denominator }));
    const customersEnd = customersStart - churned + newCustomers;
    if (customersEnd < 0) throw new FinanceError(`Month ${month}: churn took more shops than there were.`);

    // Services pay in the month a shop joins; recurring pays for every shop that stays;
    // training starts only in the month the founder offers it.
    const servicesMicroUsd = microUsdTimes(prepared.servicesPerNew, newCustomers, prepared.fx, `Services, ${month}`);
    const recurringMicroUsd = microUsdTimes(prepared.recurringPerCustomer, customersEnd, prepared.fx, `Recurring, ${month}`);
    const trainingMicroUsd =
      monthNumber >= prepared.trainingStartsAtMonth
        ? microUsdTimes(prepared.trainingPerCustomer, customersEnd, prepared.fx, `Training, ${month}`)
        : 0n;
    const revenue: RouteRevenue = {
      servicesMicroUsd,
      recurringMicroUsd,
      trainingMicroUsd,
      totalMicroUsd: servicesMicroUsd + recurringMicroUsd + trainingMicroUsd,
    };

    const directCostMicroUsd = prepared.directCostMicroUsd * BigInt(customersEnd);
    const contributionMicroUsd = revenue.totalMicroUsd - directCostMicroUsd;
    const netMicroUsd = contributionMicroUsd - fixed.totalMicroUsd;
    const cashStartMicroUsd = cash;
    cash = cashStartMicroUsd + netMicroUsd;

    if (breakEvenMonth === null && netMicroUsd >= 0n) breakEvenMonth = month;
    if (cashOutMonth === null && cash < 0n) cashOutMonth = month;

    months.push({
      month,
      monthNumber,
      customersStart,
      newCustomers,
      churnedCustomers: churned,
      customersEnd,
      revenue,
      directCostMicroUsd,
      contributionMicroUsd,
      fixedCosts: fixed,
      netMicroUsd,
      cashStartMicroUsd,
      cashEndMicroUsd: cash,
    });

    addRevenue(totalsRevenue, revenue);
    totalDirect += directCostMicroUsd;
    totalContribution += contributionMicroUsd;
    totalNet += netMicroUsd;
    customers = customersEnd;
  }

  return {
    startMonth: prepared.startMonth,
    months,
    totals: {
      revenue: totalsRevenue,
      directCostMicroUsd: totalDirect,
      contributionMicroUsd: totalContribution,
      fixedCosts: fixed,
      netMicroUsd: totalNet,
    },
    breakEvenMonth,
    cashOutMonth,
    endingCashMicroUsd: cash,
    assumptions: prepared.assumptions,
  };
}

/**
 * Twelve months of customers, revenue by the three earning routes,
 * contribution, fixed costs, net and cash. The direct cost per shop-month is
 * the contribution statement's cost side (see
 * `directCostPerCustomerFromStatement`); the model never re-derives it.
 */
export function monthlyModel(input: MonthlyModelInput): MonthlyModel {
  const parsed = parseInput(monthlyModelInputSchema, input, "The monthly model");
  return runModel(prepare(parsed));
}

// ---------------------------------------------------------------------------
// Contribution from a step 36 statement
// ---------------------------------------------------------------------------

export type StatementPerCustomer = {
  customers: number;
  directCostMicroUsd: MicroUsd;
  /** Contribution I in one USD number, or null when PKR revenue has no FX rate. */
  contributionMicroUsd: MicroUsd | null;
};

/**
 * What one customer-month costs and contributes, read from a contribution
 * statement. Null when the statement has no customer to divide by: a share of
 * nothing is not a number.
 */
export function directCostPerCustomerFromStatement(statement: MonthlyStatement): StatementPerCustomer | null {
  const customers = statement.customers.length;
  if (customers === 0) return null;
  const totals = statement.totals;
  const converted = totals.contributionI.convertedUsdMicro;
  const hasPkr = totals.revenue.some((amount) => amount.currency === "PKR");
  const contributionMicroUsd = converted ?? (hasPkr ? null : totals.contributionI.usdMicro);
  return {
    customers,
    directCostMicroUsd: totals.directCostMicroUsd,
    contributionMicroUsd,
  };
}

// ---------------------------------------------------------------------------
// Three scenarios, from multipliers the caller sets
// ---------------------------------------------------------------------------

export const scenarioMultipliersSchema = z
  .object({
    /** Multiplier on the new shops each month. */
    newCustomers: labelledNumberSchema,
    /** Multiplier on every route's price. */
    price: labelledNumberSchema,
    /** Multiplier on the direct cost of one shop-month. */
    directCost: labelledNumberSchema,
  })
  .strict();
export type ScenarioMultipliers = z.infer<typeof scenarioMultipliersSchema>;

export const scenarioSetSchema = z
  .object({
    slow: scenarioMultipliersSchema,
    expected: scenarioMultipliersSchema,
    fast: scenarioMultipliersSchema,
  })
  .strict();
export type ScenarioSet = z.infer<typeof scenarioSetSchema>;

export type ScenarioName = keyof ScenarioSet;

export type Scenario = {
  name: ScenarioName;
  multipliers: ScenarioMultipliers;
  model: MonthlyModel;
  /** How many of the twelve months end with cash at or above zero (12 = the horizon is covered). */
  monthsOfCash: number;
  cashOutMonth: string | null;
  /** The simple runway from month 1's net at the opening cash, or null when month 1 already earns. */
  runwayFromMonthOne: bigint | null;
  assumptions: AssumptionRecord[];
};

function scalePrepared(prepared: Prepared, multipliers: ScenarioMultipliers): Prepared {
  const customerFactor = fractionOf(multipliers.newCustomers.value);
  const priceFactor = fractionOf(multipliers.price.value);
  const costFactor = fractionOf(multipliers.directCost.value);
  return {
    ...prepared,
    newCustomers: prepared.newCustomers.map((count) => Number(roundFraction({ numerator: BigInt(count) * customerFactor.numerator, denominator: customerFactor.denominator }))),
    servicesPerNew: scaleMoney(prepared.servicesPerNew, priceFactor),
    recurringPerCustomer: scaleMoney(prepared.recurringPerCustomer, priceFactor),
    trainingPerCustomer: scaleMoney(prepared.trainingPerCustomer, priceFactor),
    directCostMicroUsd: roundFraction({ numerator: prepared.directCostMicroUsd * costFactor.numerator, denominator: costFactor.denominator }),
    assumptions: [
      ...prepared.assumptions,
      { field: "scenario.newCustomers", value: multipliers.newCustomers.value, label: multipliers.newCustomers.label, source: multipliers.newCustomers.source },
      { field: "scenario.price", value: multipliers.price.value, label: multipliers.price.label, source: multipliers.price.source },
      { field: "scenario.directCost", value: multipliers.directCost.value, label: multipliers.directCost.label, source: multipliers.directCost.source },
    ],
  };
}

function scenarioOf(name: ScenarioName, prepared: Prepared, multipliers: ScenarioMultipliers): Scenario {
  const model = runModel(scalePrepared(prepared, multipliers));
  const monthsOfCash = model.months.filter((month) => month.cashEndMicroUsd >= 0n).length;
  const first = model.months[0];
  return {
    name,
    multipliers,
    model,
    monthsOfCash,
    cashOutMonth: model.cashOutMonth,
    runwayFromMonthOne: first === undefined ? null : runwayMonths(prepared.openingCashMicroUsd, -first.netMicroUsd),
    assumptions: model.assumptions,
  };
}

/**
 * Slow, expected and fast, each from multipliers the caller sets and labels.
 * Fixed costs do not move with the scenario: they are fixed, and a scenario
 * that quietly cuts the founders' pay is not a scenario.
 */
export function runScenarios(input: MonthlyModelInput, multipliers: ScenarioSet): Record<ScenarioName, Scenario> {
  const parsed = parseInput(monthlyModelInputSchema, input, "The monthly model");
  const settings = parseInput(scenarioSetSchema, multipliers, "The scenarios");
  const prepared = prepare(parsed);
  return {
    slow: scenarioOf("slow", prepared, settings.slow),
    expected: scenarioOf("expected", prepared, settings.expected),
    fast: scenarioOf("fast", prepared, settings.fast),
  };
}

// ---------------------------------------------------------------------------
// The cap table: dilution by successive multiplication
// ---------------------------------------------------------------------------

export const capTableRoundSchema = z
  .object({
    /** "seed", "round two": a label, never a person's name. */
    name: z.string().min(1),
    preMoneyValuation: labelledMoneySchema,
    amountRaised: labelledMoneySchema,
    /** The option pool's target, as a percent of the post-round company ("10"). */
    optionPoolPercent: labelledNumberSchema,
  })
  .strict();
export type CapTableRoundInput = z.infer<typeof capTableRoundSchema>;

export const capTableInputSchema = z
  .object({
    /** The owners before any round. Their percents must sum to 100. */
    owners: z
      .array(z.object({ name: z.string().min(1), percent: labelledNumberSchema }).strict())
      .min(1),
    /** One to three rounds, in order. */
    rounds: z.array(capTableRoundSchema).min(1).max(3),
  })
  .strict();
export type CapTableInput = z.input<typeof capTableInputSchema>;
type ParsedCapTableInput = z.output<typeof capTableInputSchema>;

export type OwnerShare = {
  name: string;
  /** Exact share of the company, as a fraction of 1. */
  share: Fraction;
  /** The same share in basis points (6000 = 60.00%), for comparison and printing. */
  basisPoints: bigint;
  /** For reading: two decimals, rounded. The exact share is `share`. */
  text: string;
};

export type CapTableRound = {
  name: string;
  preMoneyValuation: Money;
  amountRaised: Money;
  postMoneyValuation: Money;
  /** The new investor's share of the post-round company. */
  investorShare: OwnerShare;
  /** The pool's target, as a share of the post-round company. */
  optionPoolTarget: Fraction;
  /** How much of the pool this round created: target minus what the pool already held after dilution. */
  optionPoolTopUp: Fraction;
  /** Every holder after the round, founders first, then the pool, then investors in order. */
  holders: OwnerShare[];
};

export type CapTable = {
  currency: Currency;
  before: OwnerShare[];
  rounds: CapTableRound[];
  after: OwnerShare[];
  /** The rule and the limits, printed with the table. */
  notes: string[];
};

function shareOf(name: string, share: Fraction): OwnerShare {
  const exact = reduceFraction(share);
  const basisPoints = roundFraction({ numerator: exact.numerator * 10_000n, denominator: exact.denominator });
  return { name, share: exact, basisPoints, text: percentText(basisPoints) };
}

function percentText(basisPoints: bigint): string {
  const negative = basisPoints < 0n;
  const absolute = negative ? -basisPoints : basisPoints;
  return `${negative ? "-" : ""}${absolute / 100n}.${(absolute % 100n).toString().padStart(2, "0")}%`;
}

function multiplyFractions(left: Fraction, right: Fraction): Fraction {
  return reduceFraction({ numerator: left.numerator * right.numerator, denominator: left.denominator * right.denominator });
}

function addFractions(left: Fraction, right: Fraction): Fraction {
  return reduceFraction({ numerator: left.numerator * right.denominator + right.numerator * left.denominator, denominator: left.denominator * right.denominator });
}

function subtractFractions(whole: Fraction, ...parts: Fraction[]): Fraction {
  return parts.reduce((left, right) => reduceFraction({ numerator: left.numerator * right.denominator - right.numerator * left.denominator, denominator: left.denominator * right.denominator }), whole);
}

const ONE: Fraction = { numerator: 1n, denominator: 1n };

function assertShareSumsToOne(holders: OwnerShare[], where: string): void {
  const sum = holders.reduce<Fraction>((total, holder) => addFractions(total, holder.share), { numerator: 0n, denominator: 1n });
  if (sum.numerator !== sum.denominator) {
    throw new FinanceError(`The cap table does not add up to 100% after ${where}: a bug, not a term sheet.`);
  }
}

/**
 * A cap table before the first round, after it, and after up to two more.
 *
 * Each round dilutes by multiplication, never by subtraction: 100% x 0.8 x
 * 0.75 = 60%, not 45% (100 - 20 - 25). The investor's share is the amount
 * raised over the post-money valuation; the option pool is topped up to its
 * target out of the existing holders' shares, the usual pre-money pool.
 * Real term sheets vary, and a qualified adviser checks them.
 */
export function capTable(input: CapTableInput): CapTable {
  const parsed = parseInput(capTableInputSchema, input, "The cap table");

  const currencies = new Set<Currency>([
    ...parsed.rounds.map((round) => round.preMoneyValuation.currency),
    ...parsed.rounds.map((round) => round.amountRaised.currency),
  ]);
  if (currencies.size > 1) throw new FinanceError("A cap table holds one currency: a valuation and a round cannot be added across PKR and USD without an FX rate.");
  const currency = [...currencies][0];
  if (currency === undefined) throw new FinanceError("A cap table needs at least one round.");

  let founders = parsed.owners.map((owner) => ({ name: owner.name, share: shareOfPercentText(owner.percent.value) }));
  const ownerSum = founders.reduce<Fraction>((total, owner) => addFractions(total, owner.share), { numerator: 0n, denominator: 1n });
  if (ownerSum.numerator !== ownerSum.denominator) {
    throw new FinanceError("The owners' shares must sum to exactly 100% before the first round.");
  }
  let pool = { name: "option pool", share: { numerator: 0n, denominator: 1n } as Fraction };
  let investors: Array<{ name: string; share: Fraction }> = [];

  const before = founders.map((owner) => shareOf(owner.name, owner.share));
  const rounds: CapTableRound[] = [];

  for (const round of parsed.rounds) {
    const preMoney = moneyOf(round.preMoneyValuation);
    const amountRaised = moneyOf(round.amountRaised);
    if (preMoney.currency !== currency || amountRaised.currency !== currency) {
      throw new FinanceError(`Round ${round.name} must be in ${currency}, the cap table's one currency.`);
    }
    if (preMoney.amountMinor <= 0n) throw new FinanceError(`Round ${round.name} needs a pre-money valuation above zero: a company valued at nothing gives the investor everything.`);
    if (amountRaised.amountMinor <= 0n) throw new FinanceError(`Round ${round.name} needs an amount raised above zero: a round with no money is not a round.`);

    const postMoney: Money = { amountMinor: preMoney.amountMinor + amountRaised.amountMinor, currency };
    const investorShare: Fraction = { numerator: amountRaised.amountMinor, denominator: postMoney.amountMinor };
    const poolTarget = shareOfPercentText(round.optionPoolPercent.value);
    if (poolTarget.numerator > poolTarget.denominator) throw new FinanceError(`Round ${round.name}: an option pool cannot be over 100% of the company.`);

    // The pool is diluted by this round, then topped up to its target; the
    // top-up comes out of the existing holders' shares, not the new investor's.
    const keepBeforeTopUp = subtractFractions(ONE, investorShare);
    const poolAfterDilution = multiplyFractions(pool.share, keepBeforeTopUp);
    const topUp = poolTarget.numerator * poolAfterDilution.denominator > poolAfterDilution.numerator * poolTarget.denominator
      ? subtractFractions(poolTarget, poolAfterDilution)
      : ({ numerator: 0n, denominator: 1n } as Fraction);
    const keep = subtractFractions(ONE, investorShare, topUp);

    founders = founders.map((owner) => ({ name: owner.name, share: multiplyFractions(owner.share, keep) }));
    investors = investors.map((investor) => ({ name: investor.name, share: multiplyFractions(investor.share, keep) }));
    pool = { name: pool.name, share: addFractions(multiplyFractions(pool.share, keep), topUp) };
    investors = [...investors, { name: `${round.name} investor`, share: investorShare }];

    const holders = [
      ...founders.map((owner) => shareOf(owner.name, owner.share)),
      shareOf(pool.name, pool.share),
      ...investors.map((investor) => shareOf(investor.name, investor.share)),
    ];
    assertShareSumsToOne(holders, round.name);

    rounds.push({
      name: round.name,
      preMoneyValuation: preMoney,
      amountRaised,
      postMoneyValuation: postMoney,
      investorShare: shareOf(`${round.name} investor`, investorShare),
      optionPoolTarget: reduceFraction(poolTarget),
      optionPoolTopUp: topUp,
      holders,
    });
  }

  return {
    currency,
    before,
    rounds,
    after: rounds[rounds.length - 1]?.holders ?? before,
    notes: [
      "Dilution multiplies: each round's share is the share before it times what the round leaves. 100% x 0.8 x 0.75 = 60%, not 45%.",
      "The new investor's share is the amount raised divided by the post-money valuation (pre-money plus the amount).",
      "The option pool is topped up to its target out of the existing holders' shares, the usual pre-money pool; a term sheet can put it after the money instead, and the numbers move.",
      "No shares, price per share, preferences, liquidation terms, vesting or board seats are modelled. A real cap table needs them, and a qualified adviser checks any real term sheet.",
      "Displayed shares are rounded to 0.01%; the exact fractions are kept and compared.",
    ],
  };
}

// ---------------------------------------------------------------------------
// The choose-two guard: raise only when both are true
// ---------------------------------------------------------------------------

export const raiseGuardInputSchema = z
  .object({
    /** The company's own contribution cannot fund the growth it needs. */
    contributionCannotFundGrowth: z.boolean(),
    /** The founder accepts what raising costs: control, a board, a target and a timeline. */
    acceptsWhatRaisingCosts: z.boolean(),
  })
  .strict();
export type RaiseGuardInput = z.infer<typeof raiseGuardInputSchema>;

export type RaiseGuard = {
  raise: boolean;
  missing: string[];
  note: string;
};

/**
 * The step's choose-two question, in code: money is raised only when BOTH
 * halves are true. One half alone is a reason to wait, and the guard says
 * which half is missing.
 */
export function raiseGuard(input: RaiseGuardInput): RaiseGuard {
  const parsed = parseInput(raiseGuardInputSchema, input, "The raise guard");
  const missing: string[] = [];
  if (!parsed.contributionCannotFundGrowth) missing.push("the company's own contribution can fund the growth it needs, so the money buys only a bigger bill");
  if (!parsed.acceptsWhatRaisingCosts) missing.push("the founder has not accepted what raising costs (control, a board, a target, a timeline)");
  return {
    raise: missing.length === 0,
    missing,
    note: missing.length === 0 ? "Both halves are true: raising can be weighed on its terms." : "Do not raise on one half alone.",
  };
}

// ---------------------------------------------------------------------------
// Printing
// ---------------------------------------------------------------------------

function usdText(amount: MicroUsd): string {
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const whole = absolute / MICRO_USD_PER_USD;
  const fraction = (absolute % MICRO_USD_PER_USD).toString().padStart(6, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/** The model as a plain-text table: no customer names, no hidden numbers. */
export function formatMonthlyModel(model: MonthlyModel): string {
  const lines = [
    `Twelve months from ${model.startMonth} (exact micro-USD; 1 USD = 1,000,000)`,
    "month    shops  new  services     recurring    training     contribution fixed       net         cash",
  ];
  for (const month of model.months) {
    lines.push(
      [
        month.month,
        String(month.customersEnd).padStart(5),
        String(month.newCustomers).padStart(4),
        usdText(month.revenue.servicesMicroUsd).padStart(12),
        usdText(month.revenue.recurringMicroUsd).padStart(12),
        usdText(month.revenue.trainingMicroUsd).padStart(12),
        usdText(month.contributionMicroUsd).padStart(12),
        usdText(month.fixedCosts.totalMicroUsd).padStart(11),
        usdText(month.netMicroUsd).padStart(11),
        usdText(month.cashEndMicroUsd).padStart(11),
      ].join(" "),
    );
  }
  lines.push(
    `Totals: revenue ${usdText(model.totals.revenue.totalMicroUsd)}, contribution ${usdText(model.totals.contributionMicroUsd)}, fixed ${usdText(model.totals.fixedCosts.totalMicroUsd)}, net ${usdText(model.totals.netMicroUsd)}, cash ${usdText(model.endingCashMicroUsd)}`,
    `Break-even month: ${model.breakEvenMonth ?? "none in these twelve months"}; cash out: ${model.cashOutMonth ?? "not in these twelve months"}.`,
    "Assumptions:",
  );
  for (const assumption of model.assumptions) lines.push(`  ${assumption.field} = ${assumption.value} [${assumption.label}] ${assumption.source}`);
  return lines.join("\n");
}

/** A cap table as text: before, each round, and after. */
export function formatCapTable(table: CapTable): string {
  const lines = [`Cap table (${table.currency}); shares are rounded to 0.01%, the exact fractions are kept.`, "Before:"];
  for (const owner of table.before) lines.push(`  ${owner.name}: ${owner.text}`);
  for (const round of table.rounds) {
    lines.push(
      `${round.name}: pre-money ${formatMoney(round.preMoneyValuation)}, raised ${formatMoney(round.amountRaised)}, post-money ${formatMoney(round.postMoneyValuation)}, new investor ${round.investorShare.text}, pool top-up ${shareText(round.optionPoolTopUp)}`,
    );
    for (const holder of round.holders) lines.push(`  ${holder.name}: ${holder.text}`);
  }
  return lines.join("\n");
}

/** A share of 1 as percent text ("4.50%"). */
function shareText(share: Fraction): string {
  return percentText(roundFraction({ numerator: share.numerator * 10_000n, denominator: share.denominator }));
}
