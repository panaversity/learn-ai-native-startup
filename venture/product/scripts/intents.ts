// Why: does a model pick the right parts of a screen for what a shop's owner types? Twenty requests, one short call each.
//   npm run eval:intents               asks Claude, or the model in EVAL_MODEL, and keeps a pass in evals/intents.recorded.json
//   npm run eval:intents -- --check    as in CI: scores that file, and calls no model
// It judges the first choice only. Nothing is run and no shop is read, so made-up requests are all that leaves this computer.
// The whole way, through the connector on staging, is `npm run eval:connector`. Both use the same requests and the same judge.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { problems } from "../evals/connector/judge.mjs";
import { CONNECTOR_INSTRUCTIONS } from "../src/instructions.ts";
import { Layout } from "../src/screens/layout.ts";
import { connectorTools } from "../src/tools/index.ts";
import { chooseWithGemini } from "./gemini.ts";

const NEEDED = 17; // of 20, as step 38 asks
const RECORDED = "evals/intents.recorded.json";
type Intent = { id: string; request: string; parts?: string[] };
type Choice = { id: string; stop: string | null; calls: { name: string; input: unknown }[] };
const intents = readFileSync("evals/intents.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l) as Intent);
const offered = connectorTools.filter((t) => !t.hidden);
const tools = offered.map((t) => {
  const { $schema: _, ...schema } = z.toJSONSchema(t.input, { io: "input" });
  return { name: t.name, description: t.description, input_schema: schema as Anthropic.Tool.InputSchema };
});
const known = Object.fromEntries(offered.map((t) => [t.name, { screen: Boolean(t.screen), readOnly: t.annotations.readOnlyHint === true }]));
const shown = createHash("sha256").update(JSON.stringify([CONNECTOR_INSTRUCTIONS, tools, intents])).digest("hex");

function score(by: string, choices: Choice[]): 0 | 1 {
  let right = 0;
  for (const c of intents) {
    const { stop, calls } = choices.find((x) => x.id === c.id) ?? { stop: "no answer", calls: [] };
    const wrong = problems(c, { text: "", stop: stop === "tool_use" ? "end_turn" : stop, calls: calls.map((k) => ({ ...k, result: "" })) }, known);
    if (calls.some((k) => k.name === "show_dashboard" && !Layout.safeParse(k.input).success)) wrong.push("a layout that our server refuses");
    if (!wrong.length) right += 1;
    console.log(`${wrong.length ? "WRONG" : "right"}  ${c.id}${wrong.length ? `: ${wrong.join("; ")}` : ""}`);
  }
  console.log(`\n${right} of ${intents.length} with ${by}. Needed: ${NEEDED}.`);
  return right >= NEEDED ? 0 : 1;
}

if (process.argv.includes("--check")) {
  if (!existsSync(RECORDED)) console.log(`${intents.length} intents. There is no recording yet, so this says nothing about how well a model chooses`);
  else {
    const r = JSON.parse(readFileSync(RECORDED, "utf8")) as { model: string; shown: string; choices: Choice[] };
    if (r.shown !== shown) throw new Error("A tool, the instructions or an intent changed since the recording. Run npm run eval:intents again");
    process.exitCode = score(r.model, r.choices);
  }
} else {
  const model = process.env.EVAL_MODEL ?? "claude-opus-5-6";
  const free = model.startsWith("gemini-");
  if (free && !process.env.GEMINI_API_KEY && !process.env.GEMINI_BASE_URL) throw new Error("No GEMINI_API_KEY. Put it in .dev.vars, on a line of its own");
  const system = `Today is 2026-12-02.\n${CONNECTOR_INSTRUCTIONS}`;
  const choices: Choice[] = [];
  for (const c of intents) {
    if (free) {
      const { stop, calls } = await chooseWithGemini(model, system, tools, c.request);
      choices.push({ id: c.id, stop, calls });
    } else {
      const reply = await new Anthropic().messages.create({ model, max_tokens: 4000, system, tools, messages: [{ role: "user", content: c.request }] });
      choices.push({ id: c.id, stop: reply.stop_reason, calls: reply.content.flatMap((b) => (b.type === "tool_use" ? [{ name: b.name, input: b.input }] : [])) });
    }
    console.log(`Asked ${choices.length} of ${intents.length}`);
  }
  process.exitCode = score(model, choices);
  if (!process.exitCode) writeFileSync(RECORDED, `${JSON.stringify({ model, shown, date: new Date().toISOString().slice(0, 10), choices }, null, 1)}\n`); // only a pass is worth comparing with
}
