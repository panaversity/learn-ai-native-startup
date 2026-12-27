// Generates trace.mock.json WITHOUT calling the API.
// It replays fixtures/bakery-run.mock.json through the real loop, so the trace shows
// the loop's actual behaviour (turns, tool calls, caps, cost arithmetic) with mocked
// model replies. It is NOT a real API trace: no request is sent and nothing is billed.
// Run it with: npm run mock

import { readFileSync, writeFileSync } from "node:fs";
import { runWorker } from "../src/loop.js";
import { recordedModel, type Fixture } from "../src/model.js";
import { DEFAULT_TASK, SYSTEM_PROMPT } from "../src/prompts.js";
import { lookupCategories, lookupCategoriesSchema } from "../src/tool.js";

const fixture = JSON.parse(
  readFileSync(new URL("../fixtures/bakery-run.mock.json", import.meta.url), "utf8"),
) as Fixture;

const result = await runWorker({
  model: recordedModel(fixture),
  modelId: "claude-sonnet-5-5",
  system: SYSTEM_PROMPT,
  messages: [{ role: "user", content: DEFAULT_TASK }],
  tools: [lookupCategoriesSchema],
  runTool: (name, input) => {
    if (name !== "lookupCategories") throw new Error(`Unknown tool: ${name}`);
    return lookupCategories(input);
  },
});

writeFileSync(
  new URL("../trace.mock.json", import.meta.url),
  JSON.stringify(
    {
      _mock: true,
      _note:
        "MOCK TRACE: the real loop replayed against fixtures/bakery-run.mock.json. No API call was made and no cost was incurred. The durationMs values are replay timings, not network timings. The real trace.json comes from `npx tsx src/run.ts` once the API can serve the request (the cause of the earlier HTTP 400 was not established).",
      task: DEFAULT_TASK,
      model: "claude-sonnet-5-5 (mock replies, no API call)",
      calls: result.trace,
      totalCostMicroUsd: result.costMicroUsd,
      stopReason: result.stopReason,
    },
    null,
    2,
  ),
);

console.log(
  `Mock trace written: stopped ${result.stopReason} after ${result.trace.length} call(s), counted cost $${(result.costMicroUsd / 1e6).toFixed(6)} (no API call, nothing billed)`,
);
