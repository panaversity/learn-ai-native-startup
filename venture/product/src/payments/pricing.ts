// Step 37: pricing is configuration, never a choice in the code. The founder's
// decision (venture/docs/pricing.md, venture/docs/decision-log.md) picks the
// shape, the unit, the price and the included units; this module only checks
// that every field was set and does the exact arithmetic on them.

import { z } from "zod";
import type { Money } from "../core/money.js";

/** The four plan shapes the academy's step names. All four meter the same way: a unit is a unit. */
export const PLAN_SHAPES = ["seat", "organization", "subscription", "usage"] as const;
export type PlanShape = (typeof PLAN_SHAPES)[number];

const minorUnits = z.string().regex(/^\d+$/, "Integer minor units as a string, for example 250000 for PKR 2,500.00");

export const pricingConfigSchema = z
  .object({
    planId: z.string().min(1),
    /** The founder's chosen shape; it changes what a unit means, not the arithmetic. */
    shape: z.enum(PLAN_SHAPES),
    currency: z.enum(["PKR", "USD"]),
    /** What one metered unit is: "accepted result", "seat-month", "closed month", ... */
    unitName: z.string().min(1),
    /** Price of one unit after the included units, in integer minor units. */
    unitPriceMinor: minorUnits,
    /** Units included in a period before anything is charged. */
    includedUnits: minorUnits,
    /** Whether work past the included units continues (and is billed) or is refused. */
    overageAllowed: z.boolean(),
  })
  .strict();

export type PricingConfig = z.infer<typeof pricingConfigSchema>;

/** The one place each setting is read from; no field has a default. */
export const PRICING_ENV = {
  planId: "PRICING_PLAN_ID",
  shape: "PRICING_SHAPE",
  currency: "PRICING_CURRENCY",
  unitName: "PRICING_UNIT_NAME",
  unitPriceMinor: "PRICING_UNIT_PRICE_MINOR",
  includedUnits: "PRICING_INCLUDED_UNITS",
  overageAllowed: "PRICING_OVERAGE_ALLOWED",
} as const;

export function loadPricing(env: Record<string, string | undefined>): PricingConfig {
  const missing = Object.values(PRICING_ENV).filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Pricing is configuration and must be set: missing ${missing.join(", ")}. The pricing model is the founder's decision.`);
  }
  const overage = env[PRICING_ENV.overageAllowed]!;
  if (overage !== "true" && overage !== "false") throw new Error(`${PRICING_ENV.overageAllowed} must be "true" or "false".`);
  return pricingConfigSchema.parse({
    planId: env[PRICING_ENV.planId],
    shape: env[PRICING_ENV.shape],
    currency: env[PRICING_ENV.currency],
    unitName: env[PRICING_ENV.unitName],
    unitPriceMinor: env[PRICING_ENV.unitPriceMinor],
    includedUnits: env[PRICING_ENV.includedUnits],
    overageAllowed: overage === "true",
  });
}

export function unitPrice(config: PricingConfig): Money {
  return { amountMinor: BigInt(config.unitPriceMinor), currency: config.currency };
}

export function includedUnits(config: PricingConfig): bigint {
  return BigInt(config.includedUnits);
}
