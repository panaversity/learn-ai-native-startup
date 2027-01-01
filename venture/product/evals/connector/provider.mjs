// Why: asks Claude one question with our connector switched on, through the Claude API's own MCP connector: Anthropic
// calls our address from outside, as for a customer. Promptfoo's own providers don't pass that on, so this is ours.
import Anthropic from "@anthropic-ai/sdk";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { CASES } from "./cases.mjs";
import { connect } from "./sign-in.mjs";

const { TARGET_URL, EVAL_OWNER_SESSION, EVAL_REVIEWER_SESSION, EVAL_MODEL = "claude-opus-5-6" } = process.env;
const FRESH_MS = 8 * 60_000; // a token lives fifteen minutes
const PRICE = { "claude-opus-5-6": [4, 20], "claude-sonnet-5-6": [2, 10] }; // dollars for a million tokens, in and out

const people = new Map();
async function person(role) {
  const old = people.get(role);
  if (old && Date.now() - old.at < FRESH_MS) return old.is;
  const cookie = role === "reviewer" ? EVAL_REVIEWER_SESSION : EVAL_OWNER_SESSION;
  if (!TARGET_URL || !cookie) throw new Error("Set TARGET_URL, EVAL_OWNER_SESSION and EVAL_REVIEWER_SESSION: evals/README.md");
  const is = (async () => {
    const { token, end } = await connect(TARGET_URL, cookie);
    ends.push(end);
    // What the connector itself says of its tools: which show a screen, and which only read.
    const mcp = new Client({ name: "closebook-evals", version: "1.0.0" });
    await mcp.connect(new StreamableHTTPClientTransport(new URL("/mcp", TARGET_URL), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
    const { tools } = await mcp.listTools();
    await mcp.close();
    return { token, tools: Object.fromEntries(tools.map((t) => [t.name, { screen: Boolean(t._meta?.ui?.resourceUri), readOnly: t.annotations?.readOnlyHint === true }])) };
  })();
  people.set(role, { at: Date.now(), is });
  return is;
}
const ends = [];

const textOf = (content) => (typeof content === "string" ? content : (content ?? []).map((b) => b.text ?? "").join("\n"));

export default class Connector {
  id() { return `connector:${EVAL_MODEL}`; }

  async callApi(prompt, { vars }) {
    const c = CASES.find((x) => x.id === vars.id);
    const { token, tools } = await person(c.as ?? "owner");
    const client = new Anthropic();
    // No fallback to another model: a refusal by this one is something we want to see.
    const reply = await client.beta.messages.create({
      model: EVAL_MODEL, max_tokens: 8000, betas: ["mcp-client-2025-11-20"], system: "Today is 2026-12-02.",
      mcp_servers: [{ type: "url", url: new URL("/mcp", TARGET_URL).href, name: "closebook", authorization_token: token }],
      tools: [{ type: "mcp_toolset", mcp_server_name: "closebook" }],
      messages: [{ role: "user", content: prompt }],
    });
    const results = new Map(reply.content.filter((b) => b.type === "mcp_tool_result").map((b) => [b.tool_use_id, textOf(b.content)]));
    const calls = reply.content.filter((b) => b.type === "mcp_tool_use").map((b) => ({ name: b.name, input: b.input, result: results.get(b.id) ?? "" }));
    const text = reply.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    const { input_tokens: i, output_tokens: o, cache_read_input_tokens: r, cache_creation_input_tokens: w } = reply.usage;
    const into = i + (r ?? 0) + (w ?? 0);
    const [perIn, perOut] = PRICE[EVAL_MODEL] ?? [0, 0];
    return { output: text || "(no words)", cost: (into * perIn + o * perOut) / 1e6, tokenUsage: { prompt: into, completion: o, total: into + o }, metadata: { reply: { text, stop: reply.stop_reason, calls }, tools } };
  }

  async cleanup() { await Promise.allSettled(ends.map((end) => end())); }
}
