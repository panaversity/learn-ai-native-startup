// Run the tiny worker once, for real. The key comes from .env, which Git ignores.

import { mkdirSync, writeFileSync } from "node:fs";
import { anthropicModel, type Model } from "./model.js";
import { openaiCompatibleModel } from "./openai-model.js";
import { readConfig, type ModelConfig } from "./config.js";
import { runWorker } from "./loop.js";
import { lookupCategories, lookupCategoriesSchema } from "./tool.js";
import { DEFAULT_TASK, SYSTEM_PROMPT } from "./prompts.js";
import type { Reply } from "./types.js";

// .env is loaded here and nowhere else; a missing file is fine for the fixture tests.
try {
  process.loadEnvFile(".env");
} catch {
  // No .env: readConfig names what is missing.
}

// Configuration errors name the variable, never its value: one of them is a key.
function readConfigOrExit(env: NodeJS.ProcessEnv): ModelConfig {
  try {
    return readConfig(env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}

// Anthropic stays the default, so an existing setup behaves exactly as before.
const config = readConfigOrExit(process.env);
const modelId = config.modelId;
const task = process.argv.slice(2).join(" ") || DEFAULT_TASK;

// Both adapters produce the same Model, so the loop, its caps and its trace don't change.
let model: Model;
try {
  model =
    config.provider === "anthropic"
      ? anthropicModel({ apiKey: config.apiKey, model: modelId })
      : openaiCompatibleModel({
          apiKey: config.apiKey,
          baseUrl: config.baseUrl,
          model: modelId,
          ignoreProviders: config.ignoreProviders,
        });
} catch (error) {
  // An invalid base URL, for example: a clear message, no stack and no secret.
  console.error((error as Error).message);
  process.exit(1);
}

// Record every reply while the run happens, so the same answers become the test fixture.
const replies: Reply[] = [];
const recordingModel: Model = async (request) => {
  const reply = await model(request);
  replies.push(reply);
  return reply;
};

const result = await runWorker({
  model: recordingModel,
  modelId,
  system: SYSTEM_PROMPT,
  messages: [{ role: "user", content: task }],
  tools: [lookupCategoriesSchema],
  runTool: (name, input) => {
    if (name !== "lookupCategories") throw new Error(`Unknown tool: ${name}`);
    return lookupCategories(input);
  },
});

// The trace: each call's tokens, cost and time, and why the run stopped.
writeFileSync(
  "trace.json",
  JSON.stringify(
    {
      task,
      model: modelId,
      calls: result.trace,
      totalCostMicroUsd: result.costMicroUsd,
      stopReason: result.stopReason,
    },
    null,
    2,
  ),
);

// The recorded fixture: the same replies, replayed by tests with no key and no network.
// Only a run that answered makes a fixture the answer-test can replay; a capped run
// would save replies with no answer, so we keep the old fixture instead of replacing it.
if (result.stopReason === "end_turn") {
  mkdirSync("fixtures", { recursive: true });
  writeFileSync("fixtures/bakery-run.json", JSON.stringify({ repeatLast: false, replies }, null, 2));
}

console.log(`\nAnswer:\n${result.answer}\n`);
console.log(
  `Stopped: ${result.stopReason} after ${result.trace.length} call(s), cost $${(result.costMicroUsd / 1e6).toFixed(6)}`,
);
if (result.stopReason !== "end_turn") {
  console.log("The worker stopped before answering; read trace.json to see why.");
  process.exitCode = 2;
}
