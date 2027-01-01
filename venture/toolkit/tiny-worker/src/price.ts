// Why: a run must show what it cost, and the dollar cap needs a number.
// Published prices in US dollars per million tokens, as of 2026-12-10. Prices
// change: check the provider's pricing page before a run and update the date.

export type Price = { input: number; output: number };

export const PRICES: Record<string, Price> = {
  "claude-sonnet-5-6": { input: 2, output: 10 },
  // Only for prompts up to 100K tokens. Ours are about 1K.
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  // What these would cost on Google's paid plan. Its free plan charges nothing. From price
  // lists other than Google's own, seen on 2027-01-01: check before you rely on them.
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
};

export const DEFAULT_MODEL = "claude-sonnet-5-6";

/** Why: with no known price the dollar cap would mean nothing, so fail early. */
export function priceFor(model: string): Price {
  const price = PRICES[model];
  if (!price) throw new Error(`No price for model "${model}". Add it to src/price.ts.`);
  return price;
}

export function costUsd(
  usage: { input_tokens: number; output_tokens: number },
  price: Price = priceFor(DEFAULT_MODEL),
): number {
  const dollars =
    (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1_000_000;
  // Why: round to a micro-dollar, so the trace and the cap compare cleanly.
  return Math.round(dollars * 1_000_000) / 1_000_000;
}
