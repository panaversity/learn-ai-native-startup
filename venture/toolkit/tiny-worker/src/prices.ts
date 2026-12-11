// One price list for every model the worker or the eval can use, in US dollars per
// million tokens. Prices change: check the source before trusting these.
//
// Claude: https://platform.claude.com/docs/en/about-claude/pricing, read 9 December 2026.
// Groq (free route): on Groq's free tier you pay $0, but the list price for when you
//   outgrow it is NOT filled in yet. Read it from Groq's pricing page in the console and
//   fill listInput/listOutput with the date. Until then the report says "list price unknown".
export type Price = {
  input: number; // what you actually pay, per million input tokens
  output: number; // per million output tokens
  freeTier?: boolean; // true: $0 now because of a free tier, not because it is free forever
  listInput?: number | null; // the paid price when you outgrow the free tier
  listOutput?: number | null;
};

export const PRICES_READ_ON = "2026-12-09";

export const PRICES_PER_MILLION: Record<string, Price> = {
  "claude-opus-5-5": { input: 4.0, output: 20.0 },
  "claude-sonnet-5-5": { input: 2.0, output: 10.0 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  // Free route (OpenAI-compatible API). Founder fills the list prices.
  // List prices from https://console.groq.com/docs/models, read 11 December 2026 (Qwen is a preview model).
  "openai/gpt-oss-120b": { input: 0, output: 0, freeTier: true, listInput: 0.33, listOutput: 0.71 },
  "openai/gpt-oss-20b": { input: 0, output: 0, freeTier: true, listInput: 0.17, listOutput: 0.36 },
  "qwen/qwen3.8-27b": { input: 0, output: 0, freeTier: true, listInput: 0.8, listOutput: 4.0 },
};

// Synthetic models used only by tests and the wiring check. Never a real price.
PRICES_PER_MILLION["synthetic-fake"] = { input: 1.0, output: 5.0 };
