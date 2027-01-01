// Why: a model chooses a tool by its name and description. This measures how often it chooses the right one.
// Run it with `npm run eval:tools`. It makes seventy-five short calls, three for each request, to Claude, or to the model in EVAL_MODEL. It keeps
// what the model chose in evals/tool-selection.recorded.json. With --check, as in CI, it scores that file and calls no model.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { CONNECTOR_INSTRUCTIONS } from "../src/instructions.ts";
import { connectorTools } from "../src/tools/index.ts";
import { chooseWithGemini } from "./gemini.ts";

const NEEDED = 23; // of 25, in each round on average
const ROUNDS = 3; // a model doesn't choose the same each time, so one round can pass or fail by luck
const offered = connectorTools.filter((t) => !t.hidden); // an AI app keeps the others from its model
const names = offered.map((t) => t.name);
const Case = z.strictObject({
  id: z.string(), kind: z.enum(["clear", "none", "ambiguous"]), request: z.string(),
  expect: z.array(z.enum(names as [string, ...string[]]).nullable()).min(1), why: z.string().optional(),
});
const cases = readFileSync("evals/tool-selection.jsonl", "utf8").trim().split("\n").map((line) => Case.parse(JSON.parse(line)));
const unused = names.filter((name) => !cases.some((c) => c.expect.includes(name)));
if (cases.length !== 25 || unused.length) throw new Error(`Expected twenty-five requests that cover every tool. Got ${cases.length}, and none for: ${unused.join(", ") || "-"}`);
const tools = offered.map((t) => {
  const { $schema: _, ...schema } = z.toJSONSchema(t.input, { io: "input" });
  return { name: t.name, description: t.description, input_schema: schema as Anthropic.Tool.InputSchema };
});

const RECORDED = "evals/tool-selection.recorded.json";
type Choice = { id: string; tool: string | null; stop: string | null };
/** What the model was shown. If it changes, what it chose before says nothing any more. */
const shown = createHash("sha256").update(JSON.stringify([CONNECTOR_INSTRUCTIONS, tools, cases.map((c) => c.request)])).digest("hex");

if (process.argv.includes("--check")) {
  console.log(`${cases.length} requests, ${names.length} tools, every tool covered`);
  if (!existsSync(RECORDED)) {
    console.log("There is no recording yet: no model has been asked. So this says nothing about how well one chooses");
    process.exit(0);
  }
  const recorded = JSON.parse(readFileSync(RECORDED, "utf8")) as { model: string; shown: string; choices: Choice[] };
  if (recorded.shown !== shown) throw new Error("A tool, the instructions or a request changed since the recording. Run npm run eval:tools again");
  process.exit(score(recorded.model, recorded.choices));
}

const model = process.env.EVAL_MODEL ?? "claude-opus-5-6";
const free = model.startsWith("gemini-");
if (free && !process.env.GEMINI_API_KEY && !process.env.GEMINI_BASE_URL) throw new Error("No GEMINI_API_KEY. Put it in .dev.vars, on a line of its own");
async function choose(request: string): Promise<{ tool: string | null; stop: string | null }> {
  const system = `Today is 2026-12-02.\n${CONNECTOR_INSTRUCTIONS}`;
  if (free) {
    const { tool, stop } = await chooseWithGemini(model, system, tools, request);
    return { tool, stop };
  }
  const reply = await new Anthropic().messages.create({ model, max_tokens: 4000, system, tools, messages: [{ role: "user", content: request }] });
  return { tool: reply.content.find((b) => b.type === "tool_use")?.name ?? null, stop: reply.stop_reason };
}

const choices: Choice[] = [];
const at = free ? 1 : 5; // together
for (let round = 1; round <= ROUNDS; round += 1) {
  console.log(`Round ${round} of ${ROUNDS}`);
  for (let from = 0; from < cases.length; from += at) choices.push(...await Promise.all(cases.slice(from, from + at).map(async (c) => ({ id: c.id, ...(await choose(c.request)) }))));
}
const failed = score(model, choices);
if (!failed) writeFileSync(RECORDED, `${JSON.stringify({ model, shown, choices }, null, 1)}\n`); // only a pass is worth comparing with
process.exitCode = failed;

function score(by: string, chosen: Choice[]): 0 | 1 {
  let right = 0;
  for (const c of cases) {
    const said = chosen.filter((x) => x.id === c.id).slice(0, ROUNDS).map(({ tool, stop }) => {
      const complete = stop === "tool_use" || stop === "end_turn"; // a refusal or a cut-off answer isn't a choice of "no tool"
      return { ok: complete && c.expect.includes(tool), what: complete ? (tool ?? "no tool") : `nothing (${stop})` };
    });
    const good = said.filter((x) => x.ok).length;
    right += good;
    console.log(`${good === ROUNDS ? "right" : "WRONG"}  ${c.id}: ${good} of ${ROUNDS}. Chose ${said.map((x) => x.what).join(", ")}${good === ROUNDS ? "" : `. Expected ${c.expect.map((e) => e ?? "no tool").join(" or ")}`}`);
  }
  console.log(`\n${right} of ${cases.length * ROUNDS} with ${by}. Needed: ${NEEDED * ROUNDS}.`);
  return right >= NEEDED * ROUNDS ? 0 : 1;
}
