// One real run. Needs ANTHROPIC_API_KEY in .env (run with: npm start).
// Writes trace.json (tokens, cost, time per call, no key) and saves every model
// response to test/fixtures/recorded-run.json, so tests can replay it with no key.
import Anthropic from "@anthropic-ai/sdk";
import { writeFileSync } from "node:fs";
import { runWorker, type CallModel } from "./worker.js";

const TASK = "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' and say why.";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
const recorded: Anthropic.Message[] = [];
const callModel: CallModel = async (params) => {
  const response = await client.messages.create(params);
  recorded.push(response);
  return response;
};

// A failed call (no credit, bad key, network) ends the run with a short message and
// exit code 1, instead of a long stack trace.
let result;
try {
  result = await runWorker({ task: TASK, callModel });
} catch (err) {
  if (err instanceof Anthropic.APIError) {
    console.error(`The API refused the call (${err.status}): ${err.message}`);
  } else {
    console.error("The run failed:", err);
  }
  process.exitCode = 1;
}
if (result) {
  writeFileSync("trace.json", JSON.stringify({ task: TASK, ranAt: new Date().toISOString(), ...result }, null, 2));
  writeFileSync("test/fixtures/recorded-run.json", JSON.stringify(recorded, null, 2));

  for (const t of result.trace) {
    const tools = t.toolsRequested.map((x) => `${x.name}(${JSON.stringify(x.input)})`).join(", ") || "none";
    console.log(`turn ${t.turn}: stop=${t.stopReason} tools=${tools} in=${t.inputTokens} out=${t.outputTokens} $${t.costUsd.toFixed(5)} ${t.ms}ms`);
  }
  console.log(`stopped because: ${result.stoppedBecause}; total $${result.totalCostUsd.toFixed(5)}`);
  console.log(`answer:\n${result.answer ?? "(none)"}`);
}
