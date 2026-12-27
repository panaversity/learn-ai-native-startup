// One Ledger Desk job: one month of books kept and closed for one shop.
// Every number is an assumption with a label until a step measures it.

import type { JobModel } from "./model.js";

export const ledgerDeskJob: JobModel = {
  work: [
    { name: "categorize transactions", itemsPerJob: 120, modelItemsPerJob: 120, inputTokensPerItem: 400, outputTokensPerItem: 30, modelId: "claude-sonnet-5-5" },
    // Exact matches are plain code; only the unclear ones go to the model.
    { name: "match bank lines", itemsPerJob: 120, modelItemsPerJob: 20, inputTokensPerItem: 200, outputTokensPerItem: 20, modelId: "claude-sonnet-5-5" },
    { name: "chase exceptions", itemsPerJob: 10, modelItemsPerJob: 10, inputTokensPerItem: 800, outputTokensPerItem: 80, modelId: "claude-sonnet-5-5" },
    { name: "prepare reports", itemsPerJob: 3, modelItemsPerJob: 3, inputTokensPerItem: 4000, outputTokensPerItem: 500, modelId: "claude-sonnet-5-5" },
  ],
  runtimeMinutesPerJob: { value: 5, label: "guessed", note: "no measurement yet" },
  runtimeCostPerMinuteUsd: { value: 0.0001, label: "guessed", note: "no measurement yet" },
  reviewMinutesPerJob: { value: 30, label: "guessed", note: "the expert's review of a month; no measurement yet" },
  reviewerHourlyCostUsd: { value: 10, label: "guessed", note: "no quote from an expert yet" },
};

// PKR 2,500 a month at an assumed 280 PKR/USD: a hypothesis, not a quote.
export const pricePerResultMicroUsd = Math.round((2500 / 280) * 1_000_000);
