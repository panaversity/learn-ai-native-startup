// Why: MCP requests as they are on the wire, so that a test can send what a good app never would.
import { exports } from "cloudflare:workers";
import { MCP } from "../mcp/connect.ts";

export const TASKS = { extensions: { "io.modelcontextprotocol/tasks": {} } };
export const FORMS = { elicitation: { form: {} } };
type Reply = { status: number; result?: any; error?: { code: number; message: string; data?: any } };

export async function rpc(access: string, method: string, params: Record<string, unknown> = {}, capabilities: object = {}, headers: Record<string, string> = {}): Promise<Reply> {
  const name = params.name ?? params.taskId;
  const response = await exports.default.fetch(MCP, {
    method: "POST",
    headers: { authorization: `Bearer ${access}`, host: "closebook.test", "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2026-07-28", "mcp-method": method, ...(typeof name === "string" && { "mcp-name": name }), ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" }, "io.modelcontextprotocol/clientCapabilities": capabilities } } }),
  });
  const text = await response.text();
  const json = text.startsWith("{") ? text : /^data: (\{.*)$/m.exec(text)?.[1];
  return { status: response.status, ...(json ? JSON.parse(json) : {}) };
}
export const callTool = (access: string, name: string, args: object, capabilities: object = {}, more: object = {}) => rpc(access, "tools/call", { name, arguments: args, ...more }, capabilities);
