// Why: one real run proves the loop works against the live model, and shows
// what it cost. The key comes from .env, which Git ignores.

import { writeFileSync } from "node:fs";
import { runLoop } from "./loop.ts";
import { modelCall } from "./model.ts";
import { DEFAULT_MODEL, priceFor } from "./price.ts";

const MODEL = process.env.WORKER_MODEL || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
const TASK =
  "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' " +
  "for the business 'Sample Bakery', and say why.";

const result = await runLoop({
  callModel: modelCall(MODEL),
  task: TASK,
  price: priceFor(MODEL),
});

writeFileSync("trace.json", JSON.stringify({ model: MODEL, ...result }, null, 2) + "\n");

console.log(`Model: ${MODEL}`);
console.log(`Stop reason: ${result.stopReason}`);
console.log(`Calls: ${result.trace.length}, tool calls: ${result.toolCalls}`);
console.log(`Cost at list price: $${result.totalCostUsd}`);
console.log(`Answer: ${result.answer || "(none)"}`);
