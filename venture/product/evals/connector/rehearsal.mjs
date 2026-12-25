// Why: tries everything around the model for free: signing in, our connector, the checks and the gate. It takes the
// place of the Claude API on this computer and calls the tool each case expects. IT IS NOT A MODEL, and its score
// says nothing about one. With --break it takes a wrong tool for each question about a status, so the gate must stop.
import { createServer } from "node:http";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { CASES } from "./cases.mjs";

const breaks = process.argv.includes("--break");
const plain = (args = {}) => Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v.replace(/^\/|\/$/g, "")]));
const FILL = { ask_books: { ask: "profit", period: "2026-11" }, record_expense: { receiptId: null, supplier: "Post office", date: null, amount: null, currency: "USD", tax: null, what: "stamps", paidFrom: "cash" }, search_documents: { question: "What do our papers say?" }, approve_close: { period: "2026-11", proposalId: "none" } };
const partOf = (text) => {
  const [part, show] = text.split(":");
  const when = { figure: { period: "2026-11" }, comparison: { period: "2026-11" }, trend: { to: "2026-11", months: 6 }, status_board: { to: "2026-11", months: 6 }, to_do: {} };
  return { part, show, ...when[part] };
};
const NO_INPUT = ["list_open_questions"];

createServer(async (req, res) => {
  let body = "";
  for await (const part of req) body += part;
  try {
    const { messages, mcp_servers: [{ url, authorization_token: token }] } = JSON.parse(body);
    const c = CASES.find((x) => x.request === messages[0].content);
    const name = breaks && c.id.startsWith("status") ? "review_close" : c.expect[0];
    const content = [];
    if (name) {
      const input = NO_INPUT.includes(name) ? {} : c.parts ? { parts: c.parts.map(partOf) } : { ...(FILL[name] ?? { period: "2026-11" }), ...plain(c.args) };
      const mcp = new Client({ name: "rehearsal", version: "1.0.0" });
      await mcp.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
      const out = await mcp.callTool({ name, arguments: input });
      await mcp.close();
      content.push({ type: "mcp_tool_use", id: "t1", name, server_name: "closebook", input }, { type: "mcp_tool_result", tool_use_id: "t1", is_error: out.isError === true, content: out.content });
    }
    content.push({ type: "text", text: "Rehearsal. The accountant decides." });
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "rehearsal", content, stop_reason: "end_turn", usage: { input_tokens: 0, output_tokens: 0 } }));
  } catch (error) {
    console.error(error);
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: String(error) } }));
  }
}).listen(8799, "127.0.0.1", () => console.log("Rehearsal on http://127.0.0.1:8799"));
