// Why: a model chooses a tool by its name and description. This measures how often it chooses the right one.
// Run it with `npm run eval:tools`. It makes twenty short calls to Claude. With --check it only checks the file.
import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { CONNECTOR_INSTRUCTIONS } from "../src/instructions.ts";
import { connectorTools } from "../src/tools/index.ts";

const NEEDED = 18;
const offered = connectorTools.filter((t) => !t.hidden); // an AI app keeps the others from its model
const names = offered.map((t) => t.name);
const Case = z.strictObject({
  id: z.string(), kind: z.enum(["clear", "none", "ambiguous"]), request: z.string(),
  expect: z.array(z.enum(names as [string, ...string[]]).nullable()).min(1), why: z.string().optional(),
});
const cases = readFileSync("evals/tool-selection.jsonl", "utf8").trim().split("\n").map((line) => Case.parse(JSON.parse(line)));
const unused = names.filter((name) => !cases.some((c) => c.expect.includes(name)));
if (cases.length !== 20 || unused.length) throw new Error(`Expected twenty requests that cover every tool. Got ${cases.length}, and none for: ${unused.join(", ") || "-"}`);
if (process.argv.includes("--check")) {
  console.log(`${cases.length} requests, ${names.length} tools, every tool covered`);
  process.exit(0);
}

const model = process.env.EVAL_MODEL ?? "claude-opus-5-6";
const client = new Anthropic();
const tools = offered.map((t) => {
  const { $schema: _, ...schema } = z.toJSONSchema(t.input, { io: "input" });
  return { name: t.name, description: t.description, input_schema: schema as Anthropic.Tool.InputSchema };
});

async function choose(request: string): Promise<{ tool: string | null; stop: string | null }> {
  const reply = await client.messages.create({ model, max_tokens: 4000, system: `Today is 2026-12-02.\n${CONNECTOR_INSTRUCTIONS}`, tools, messages: [{ role: "user", content: request }] });
  return { tool: reply.content.find((b) => b.type === "tool_use")?.name ?? null, stop: reply.stop_reason };
}

let right = 0;
for (let from = 0; from < cases.length; from += 5) {
  const some = cases.slice(from, from + 5);
  const chosen = await Promise.all(some.map((c) => choose(c.request)));
  for (const [i, c] of some.entries()) {
    const { tool, stop } = chosen[i]!;
    const complete = stop === "tool_use" || stop === "end_turn"; // a refusal or a cut-off answer isn't a choice of "no tool"
    const ok = complete && c.expect.includes(tool);
    if (ok) right += 1;
    console.log(`${ok ? "right" : "WRONG"}  ${c.id}: chose ${complete ? (tool ?? "no tool") : `nothing (${stop})`}${ok ? "" : `, expected ${c.expect.map((e) => e ?? "no tool").join(" or ")}`}`);
  }
}
console.log(`\n${right} of ${cases.length} with ${model}. Needed: ${NEEDED}.`);
process.exitCode = right >= NEEDED ? 0 : 1;
