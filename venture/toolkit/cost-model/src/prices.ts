// One place for model prices in this project. It mirrors
// venture/toolkit/tiny-worker/src/prices.ts: change both together.
// Price per million tokens (MTok), read from
// platform.claude.com/docs/en/about-claude/pricing on 2026-12-14.
// Prices change: reread them and update the date before quoting a cost.

export type ModelPrices = { input: number; output: number };

export const PRICES_READ_ON = "2026-12-14";

export const PRICES_USD_PER_MTOK: Record<string, ModelPrices> = {
  "claude-sonnet-5-5": { input: 2, output: 10 },
};

export function requirePrices(modelId: string): ModelPrices {
  const prices = PRICES_USD_PER_MTOK[modelId];
  if (!prices) {
    throw new Error(
      `No price for model ${modelId}; check the pricing page, add it to PRICES_USD_PER_MTOK and update PRICES_READ_ON.`,
    );
  }
  return prices;
}
