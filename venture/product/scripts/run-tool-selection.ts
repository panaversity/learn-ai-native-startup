// Run the tool-selection eval: each request goes to the model with the SAME
// tool list the MCP server shows it, and the model's choice is scored.
// The model's choices come from the model - never written by hand.
//
// Needs a model endpoint and key in the environment (never in a file):
//   OPENAI_COMPAT_BASE_URL, OPENAI_COMPAT_API_KEY, MODEL (default below)
// Usage, from venture/product: node <compiled>/scripts/run-tool-selection.js

import { readFileSync } from "node:fs";
import { z } from "zod";
import { modelVisibleTools } from "../src/mcp/server.js";
import { score, type SelectionCase } from "./score-tool-selection.js";

const baseUrl = process.env.OPENAI_COMPAT_BASE_URL;
const apiKey = process.env.OPENAI_COMPAT_API_KEY;
const model = process.env.MODEL ?? "gemini-3.1-flash-lite";
if (!baseUrl || !apiKey) {
  console.error("Set OPENAI_COMPAT_BASE_URL and OPENAI_COMPAT_API_KEY (and MODEL if not the default).");
  process.exit(1);
}

// The same tool metadata an MCP client sees: name, description, input schema.
const tools = modelVisibleTools().map((tool) => ({
  type: "function" as const,
  function: {
    name: tool.name,
    description: tool.description,
    parameters: z.toJSONSchema(tool.input),
  },
}));

const system =
  "You are the tool chooser for Ledger Desk, a bookkeeping product for a shop's books. " +
  "Choose at most one tool for the user's request, or none when no tool fits or the request needs no tool. " +
  "Never invent a tool.";

type ChatResponse = {
  choices?: Array<{ message?: { tool_calls?: Array<{ function?: { name?: string } }> } }>;
};

async function choose(request: string): Promise<string | null> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        tool_choice: "auto",
        tools,
        messages: [
          { role: "system", content: system },
          { role: "user", content: request },
        ],
      }),
    });
    if (response.status === 429 && attempt <= 4) {
      // The free tier's rate limit: wait, then try the same request again.
      await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
      continue;
    }
    // Never put the provider's response body into an error: it can echo request or key context.
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = (await response.json()) as ChatResponse;
    return body.choices?.[0]?.message?.tool_calls?.[0]?.function?.name ?? null;
  }
}

const cases = readFileSync("evals/tool-selection.jsonl", "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => JSON.parse(line) as SelectionCase);

const choices: Record<string, string | null> = {};
for (const [index, one] of cases.entries()) {
  const n = index + 1;
  choices[String(n)] = await choose(one.request);
  console.log(`${n}. ${choices[String(n)] ?? "no tool"} <- ${one.request}`);
}

const result = score(cases, choices);
console.log(`Tool selection (${model}): ${result.right} of ${result.total} (target: at least 18)`);
for (const miss of result.misses) {
  console.log(`  MISS ${miss.n}. expected ${miss.expected ?? "no tool"}, got ${miss.got ?? "no tool"}: ${miss.request}`);
}
