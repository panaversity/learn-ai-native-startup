// One place for model prices, so the worker, the eval and the report agree.
// Price per million tokens (MTok). Each entry's comment carries its own source URL
// and the date it was read there; PRICES_READ_ON is the latest of those dates.
// Prices change: reread them and update the entry and the date before you quote a cost.

export type ModelPrices = { input: number; output: number };

export const PRICES_READ_ON = "2026-12-20";

export const PRICES_USD_PER_MTOK: Record<string, ModelPrices> = {
  // https://platform.claude.com/docs/en/about-claude/pricing, read 14 Dec 2026.
  "claude-sonnet-5-5": { input: 2, output: 10 },
  // OpenRouter's free variant: its official models catalog lists prompt and completion
  // at $0 per token (https://openrouter.ai/api/v1/models, checked 14 Dec 2026).
  // Free means $0 per token, not unlimited: the free tier has request limits.
  "z-ai/glm-5.3:free": { input: 0, output: 0 },
  // Another OpenRouter free variant, also $0 per token in the same catalog
  // (https://openrouter.ai/api/v1/models, checked 19 Dec 2026).
  "nvidia/nemotron-3.5-lightning:free": { input: 0, output: 0 },
  // The eval's earlier frontier candidates: also $0 per token in the same catalog
  // (https://openrouter.ai/api/v1/models, checked 20 Dec 2026).
  "nvidia/nemotron-3-ultra-550b-a55b:free": { input: 0, output: 0 },
  "nvidia/nemotron-3.5-super-vl:free": { input: 0, output: 0 },
  // Gemini models, standard paid-tier rates read from
  // https://ai.google.dev/gemini-api/docs/pricing on 2026-12-20. Both are free of
  // charge on the free tier (where this eval runs) and paid rates are used here so the
  // cost per job reflects the published list price if the founder moves to paid.
  // Gemini 3.6 Flash is $0.75 / $3.75 through 31 Dec 2026, then $1.50 / $7.50
  // from 1 Jan 2027.
  "gemini-3.6-flash": { input: 0.75, output: 3.75 },
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
  // Tried as the first frontier tier; its free-tier daily quota was too small for
  // the twenty-case eval (the run hit 429s until the Pacific-time quota reset).
  "gemini-4-helium": { input: 1.5, output: 7.5 },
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

// Money in integer micro-dollars (1e-6 USD), so sums can't drift with floating point:
// tokens x dollars-per-MTok is already micro-dollars.
export function costMicroUsd(
  modelId: string,
  usage: { input_tokens: number; output_tokens: number },
): number {
  const prices = requirePrices(modelId);
  // Price is USD per MTok, so one token costs `price` micro-dollars. Scale to
  // integer micro-dollars per MTok and round once, so a fractional price such as
  // $0.30 never leaves 300.00000000000006 in the total.
  const MICRO_PER_USD = 1_000_000;
  const inputMicroPerMTok = Math.round(prices.input * MICRO_PER_USD);
  const outputMicroPerMTok = Math.round(prices.output * MICRO_PER_USD);
  return Math.round(
    (usage.input_tokens * inputMicroPerMTok + usage.output_tokens * outputMicroPerMTok) / MICRO_PER_USD,
  );
}
