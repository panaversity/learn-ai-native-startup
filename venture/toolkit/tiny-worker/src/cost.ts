// Cost of one call. Prices live in prices.ts (one file, with the date they were read).
// Thinking tokens are billed as output tokens, so they are already inside output_tokens.
// Unknown model: throw, rather than silently call it free.
import { PRICES_PER_MILLION } from "./prices.js";
export { PRICES_PER_MILLION } from "./prices.js";

export function callCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = PRICES_PER_MILLION[model];
  if (!price) throw new Error(`No price for model ${model}; add it to src/prices.ts`);
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}

/** What the same tokens would cost at the paid list price; null if the list price isn't filled in. */
export function listCostUsd(model: string, inputTokens: number, outputTokens: number): number | null {
  const price = PRICES_PER_MILLION[model];
  if (!price) throw new Error(`No price for model ${model}; add it to src/prices.ts`);
  if (!price.freeTier) return callCostUsd(model, inputTokens, outputTokens);
  if (price.listInput == null || price.listOutput == null) return null;
  return (inputTokens * price.listInput + outputTokens * price.listOutput) / 1_000_000;
}
