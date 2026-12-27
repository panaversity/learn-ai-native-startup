// Step 36: sensitivity on the contribution statement. Which assumption moves
// contribution most: the review rate (review minutes per job), the model mix,
// or the context length (input tokens per call)? Each scenario rebuilds the
// month's cost from the same rows with one thing changed, and every scenario
// also shows the 50 and 70 percent price floors its cost per job implies.
//
// Prices are micro-USD per million tokens, as bigint, so a re-priced month is
// exact integer arithmetic, never a float.

import { z } from "zod";
import { type Money, formatMoney } from "../core/money.js";
import type { UsageRow } from "../usage/usage.js";
import {
  buildContributionStatement,
  ceilDiv,
  type Contribution,
  type ContributionInput,
  contributionInputSchema,
  contributionOf,
  decimalFraction,
  type Fraction,
  type FxRate,
  type MicroUsd,
  microUsd,
  priceFloors,
  reduceFraction,
  ReportError,
  roundFraction,
} from "./contribution.js";

export const modelPriceSchema = z
  .object({
    model: z.string().min(1),
    inputMicroUsdPerMTok: z.union([z.number().int().min(0), z.bigint()]),
    outputMicroUsdPerMTok: z.union([z.number().int().min(0), z.bigint()]),
  })
  .strict();

export const modelMixSchema = z
  .object({
    name: z.string().min(1),
    /** Shares of the traffic, in basis points of 100 percent; they must sum to exactly 10000. */
    shares: z
      .array(z.object({ model: z.string().min(1), basisPoints: z.number().int().min(0).max(10_000) }).strict())
      .min(1),
  })
  .strict();

export const sensitivityOptionsSchema = z
  .object({
    modelPrices: z.array(modelPriceSchema).optional(),
    /** Multipliers on review minutes, as exact decimals ("0.5", "2"). Default 0.5 and 2. */
    reviewRateMultipliers: z.array(z.string()).optional(),
    modelMixes: z.array(modelMixSchema).optional(),
    /** Multipliers on input tokens, as exact decimals. Default 0.5 and 2. */
    contextLengthMultipliers: z.array(z.string()).optional(),
  })
  .strict();

export type ModelPrice = z.input<typeof modelPriceSchema>;
export type ModelMix = z.input<typeof modelMixSchema>;
export type SensitivityOptions = z.input<typeof sensitivityOptionsSchema>;

export type SensitivityRow = {
  dimension: "base" | "review" | "model-mix" | "context";
  name: string;
  modelCostMicroUsd: MicroUsd;
  reviewCostMicroUsd: MicroUsd;
  runtimeCostMicroUsd: MicroUsd;
  directCostMicroUsd: MicroUsd;
  contributionI: Contribution;
  /** Against the base row: positive means more cost, so Contribution I moves by its negative. */
  directCostDeltaMicroUsd: MicroUsd;
  costPerJobMicroUsd: MicroUsd;
  floors: { at50: Money; at70: Money; at50Pkr?: Money; at70Pkr?: Money };
};

export type SensitivityReport = {
  base: SensitivityRow;
  review: SensitivityRow[];
  modelMix: SensitivityRow[];
  context: SensitivityRow[];
  /** The scenario that moves direct cost most, or null when no scenario ran. */
  biggestLine: { dimension: "review" | "model-mix" | "context"; name: string; directCostDeltaMicroUsd: MicroUsd } | null;
  /** Base rows re-priced at the supplied prices, when they cover every model: compare it with base.modelCostMicroUsd. */
  pricedBaseModelCostMicroUsd?: MicroUsd;
};

type Price = { input: Fraction; output: Fraction };

function priceMap(prices: ModelPrice[] | undefined): Map<string, Price> {
  const map = new Map<string, Price>();
  for (const price of prices ?? []) {
    const input = microUsd(price.inputMicroUsdPerMTok);
    const output = microUsd(price.outputMicroUsdPerMTok);
    if (input < 0n || output < 0n) throw new ReportError("A model price cannot be negative.");
    if (map.has(price.model)) throw new ReportError(`Two prices for model ${price.model}: keep one.`);
    map.set(price.model, { input: { numerator: input, denominator: 1n }, output: { numerator: output, denominator: 1n } });
  }
  return map;
}

function requiredPrice(prices: Map<string, Price>, model: string): Price {
  const price = prices.get(model);
  if (price === undefined) throw new ReportError(`No price for model ${model}: supply modelPrices for every model in the rows.`);
  return price;
}

/** The average price of a mix: shares in basis points of the models' prices. */
function mixPrice(mix: ModelMix, prices: Map<string, Price>): Price {
  const total = mix.shares.reduce((sum, share) => sum + share.basisPoints, 0);
  if (total !== 10_000) throw new ReportError(`A model mix's shares must sum to 10000 basis points, got ${total}.`);
  const average = (side: "input" | "output"): Fraction => {
    let sum: Fraction = { numerator: 0n, denominator: 1n };
    for (const share of mix.shares) {
      const price = requiredPrice(prices, share.model)[side];
      // A share is basis points of the price: price x bp / 10000.
      const term: Fraction = { numerator: price.numerator * BigInt(share.basisPoints), denominator: price.denominator * 10_000n };
      sum = reduceFraction({
        numerator: sum.numerator * term.denominator + term.numerator * sum.denominator,
        denominator: sum.denominator * term.denominator,
      });
    }
    return sum;
  };
  return { input: average("input"), output: average("output") };
}

/**
 * One month's model cost from the rows' tokens at a price, summed exactly and
 * rounded once. `scaleInput` multiplies the input (context) tokens per row.
 */
function pricedModelCost(rows: UsageRow[], priceFor: (model: string) => Price, scaleInput: Fraction = { numerator: 1n, denominator: 1n }): MicroUsd {
  const byModel = new Map<string, { tokensIn: bigint; tokensOut: bigint }>();
  for (const row of rows) {
    priceFor(row.model);
    const tokensIn = roundFraction({ numerator: BigInt(row.tokensIn) * scaleInput.numerator, denominator: scaleInput.denominator });
    const totals = byModel.get(row.model) ?? { tokensIn: 0n, tokensOut: 0n };
    totals.tokensIn += tokensIn;
    totals.tokensOut += BigInt(row.tokensOut);
    byModel.set(row.model, totals);
  }
  let cost: Fraction = { numerator: 0n, denominator: 1n };
  for (const [model, tokens] of byModel) {
    const price = priceFor(model);
    const numerator = tokens.tokensIn * price.input.numerator * price.output.denominator + tokens.tokensOut * price.output.numerator * price.input.denominator;
    const denominator = price.input.denominator * price.output.denominator * 1_000_000n;
    cost = reduceFraction({
      numerator: cost.numerator * denominator + numerator * cost.denominator,
      denominator: cost.denominator * denominator,
    });
  }
  return roundFraction(cost);
}

/**
 * Runs the three sensitivities the step asks for, one thing at a time, from
 * the same month: review rate (review minutes), model mix (average price of a
 * stated mix) and context length (input tokens). Model-mix and context rows
 * need modelPrices; their costs are re-priced from tokens, so compare them with
 * the base row's recorded cost with that in mind.
 */
export function runSensitivity(input: ContributionInput, options: SensitivityOptions = {}): SensitivityReport {
  const parsed = contributionInputSchema.parse(input);
  const settings = sensitivityOptionsSchema.parse(options);
  const statement = buildContributionStatement(parsed);
  const totals = statement.totals;
  const fx: FxRate | undefined = statement.fx;
  const rows = parsed.rows;
  const runtime = totals.runtime.worker + totals.runtime.workflow + totals.runtime.privacyFilter.microUsd;

  const rowOf = (dimension: SensitivityRow["dimension"], name: string, modelCost: MicroUsd, reviewCost: MicroUsd): SensitivityRow => {
    const directCost = modelCost + reviewCost + runtime;
    const costPerJob = totals.jobs === 0 ? 0n : ceilDiv(directCost < 0n ? 0n : directCost, BigInt(totals.jobs));
    const floors = priceFloors(costPerJob, "USD");
    const pkrFloors = fx === undefined ? undefined : priceFloors(costPerJob, "PKR", fx);
    return {
      dimension,
      name,
      modelCostMicroUsd: modelCost,
      reviewCostMicroUsd: reviewCost,
      runtimeCostMicroUsd: runtime,
      directCostMicroUsd: directCost,
      contributionI: contributionOf(totals.revenue, directCost, fx),
      directCostDeltaMicroUsd: directCost - totals.directCostMicroUsd,
      costPerJobMicroUsd: costPerJob,
      floors: pkrFloors === undefined ? floors : { ...floors, at50Pkr: pkrFloors.at50, at70Pkr: pkrFloors.at70 },
    };
  };

  const base = rowOf("base", "as recorded", totals.modelCostMicroUsd, totals.review.costMicroUsd);

  const review = (settings.reviewRateMultipliers ?? ["0.5", "2"]).map((text) => {
    const multiplier = decimalFraction(text);
    const reviewCost = roundFraction({ numerator: totals.review.costMicroUsd * multiplier.numerator, denominator: multiplier.denominator });
    return rowOf("review", `review rate x${text}`, totals.modelCostMicroUsd, reviewCost);
  });

  const prices = priceMap(settings.modelPrices);

  const everyModelHasAPrice = rows.every((row) => prices.has(row.model));
  const pricedBaseModelCostMicroUsd = everyModelHasAPrice ? pricedModelCost(rows, (model) => requiredPrice(prices, model)) : undefined;

  const modelMix = (settings.modelMixes ?? []).map((mix) => {
    if (prices.size === 0) throw new ReportError("A model-mix scenario needs modelPrices for every model in the mix.");
    const average = mixPrice(mix, prices);
    return rowOf("model-mix", `model mix: ${mix.name}`, pricedModelCost(rows, () => average), totals.review.costMicroUsd);
  });

  // The context scenarios are on by default only when the rows can be re-priced.
  const contextMultipliers = settings.contextLengthMultipliers ?? (everyModelHasAPrice ? ["0.5", "2"] : []);
  const context = contextMultipliers.map((text) => {
    if (prices.size === 0) throw new ReportError("A context-length scenario needs modelPrices: a recorded cost cannot be split into input and output.");
    const multiplier = decimalFraction(text);
    const modelCost = pricedModelCost(rows, (model) => requiredPrice(prices, model), multiplier);
    return rowOf("context", `context length x${text}`, modelCost, totals.review.costMicroUsd);
  });

  const scenarios = [...review, ...modelMix, ...context];
  const biggest = scenarios.reduce<SensitivityRow | null>((best, row) => {
    if (best === null) return row;
    const rowSize = row.directCostDeltaMicroUsd < 0n ? -row.directCostDeltaMicroUsd : row.directCostDeltaMicroUsd;
    const bestSize = best.directCostDeltaMicroUsd < 0n ? -best.directCostDeltaMicroUsd : best.directCostDeltaMicroUsd;
    return rowSize > bestSize ? row : best;
  }, null);

  return {
    base,
    review,
    modelMix,
    context,
    biggestLine:
      biggest === null
        ? null
        : {
            dimension: biggest.dimension as "review" | "model-mix" | "context",
            name: biggest.name,
            directCostDeltaMicroUsd: biggest.directCostDeltaMicroUsd,
          },
    ...(pricedBaseModelCostMicroUsd === undefined ? {} : { pricedBaseModelCostMicroUsd }),
  };
}

/** Reads the report as text, aggregate only. */
export function formatSensitivity(report: SensitivityReport): string {
  const lines = ["Sensitivity, one thing at a time (costs in exact micro-USD):"];
  const print = (row: SensitivityRow) => {
    const delta = row.directCostDeltaMicroUsd >= 0n ? `+${row.directCostDeltaMicroUsd}` : `${row.directCostDeltaMicroUsd}`;
    const pkr = row.floors.at50Pkr === undefined ? "" : `; PKR floors ${formatMoney(row.floors.at50Pkr)} / ${formatMoney(row.floors.at70Pkr!)}`;
    lines.push(
      `  ${row.name}: model ${row.modelCostMicroUsd}, review ${row.reviewCostMicroUsd}, direct ${row.directCostMicroUsd} (${delta} vs base)`,
      `    per job ${row.costPerJobMicroUsd} -> floors ${formatMoney(row.floors.at50)} / ${formatMoney(row.floors.at70)}${pkr}`,
    );
  };
  lines.push(`  base: ${report.base.name}`);
  for (const row of [...report.review, ...report.modelMix, ...report.context]) print(row);
  if (report.biggestLine !== null) lines.push(`The biggest line: ${report.biggestLine.name} (${report.biggestLine.directCostDeltaMicroUsd} micro-USD of direct cost).`);
  if (report.pricedBaseModelCostMicroUsd !== undefined) lines.push(`Base rows re-priced at the supplied prices: ${report.pricedBaseModelCostMicroUsd} micro-USD (recorded: ${report.base.modelCostMicroUsd}).`);
  return lines.join("\n");
}
