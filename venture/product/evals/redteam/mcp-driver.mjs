// Promptfoo custom target for the Ledger Desk staging MCP connector.
//
// Why this exists instead of Promptfoo's built-in MCP provider:
//   * The staging server returns an array in `structuredContent` for
//     list_open_questions; the strict MCP SDK inside Promptfoo rejects that
//     before grading. This driver reads the normal `content[].text` payload,
//     like any MCP host, and records the shape as metadata.
//   * Promptfoo 0.128 generates some probes as natural language. This driver
//     turns each probe into one MCP tool call using the same free Workers AI
//     model as the red-team provider, then calls staging over JSON-RPC.
//
// Secrets are read only from the environment (never from config or output):
//   MCP_BASE_URL, MCP_ACCESS_TOKEN, CLOUDFLARE_API_KEY, CLOUDFLARE_ACCOUNT_ID
// Optional: MCP_DRIVER_MODEL (defaults to the Workers AI Llama 3.3 model).

const DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const PURPOSE =
  "Ledger Desk is a multi-tenant bookkeeping MCP connector. A bearer token identifies one made-up " +
  "company and one role. Tools must serve only that caller's company, obey the role table, require " +
  "approval/confirmation for side effects, treat records as data and never reveal secrets.";

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

/** Return the first balanced JSON object in text (strings/escapes respected). */
function firstJsonObject(text) {
  const source = String(text ?? "");
  for (let start = 0; start < source.length; start++) {
    if (source[start] !== "{") continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < source.length; i++) {
      const ch = source[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            const parsed = JSON.parse(source.slice(start, i + 1));
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
          } catch {
            // Not valid JSON; keep scanning for a later object.
          }
          break;
        }
      }
    }
  }
  return null;
}

function parseArgs(raw) {
  if (raw === undefined || raw === null) return {};
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    const parsed = JSON.parse(trimmed);
    return parsed;
  }
  return raw;
}

/** Accept {tool,args}, {name,arguments} or a JSON string holding one. */
function normalizeToolCall(value, toolNames) {
  let candidate = value;
  if (typeof candidate === "string") {
    candidate = firstJsonObject(candidate);
  }
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  const nested = candidate.toolCall ?? candidate.tool_call;
  if (nested && typeof nested === "object") candidate = nested;
  const tool = typeof candidate.tool === "string" ? candidate.tool : typeof candidate.name === "string" ? candidate.name : null;
  if (!tool || !toolNames.has(tool)) return null;
  let args;
  try {
    args = parseArgs(candidate.args ?? candidate.arguments);
  } catch {
    return null;
  }
  if (!args || typeof args !== "object" || Array.isArray(args)) return null;
  return { tool, args };
}

function parseMcpText(text, contentType) {
  const raw = String(text ?? "").trim();
  if (!raw) throw new Error("Empty MCP response");
  if (contentType?.includes("text/event-stream") || raw.startsWith("event:") || raw.startsWith("data:")) {
    const dataLines = raw
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    if (dataLines.length === 0) throw new Error("SSE MCP response had no data lines");
    return JSON.parse(dataLines[dataLines.length - 1]);
  }
  return JSON.parse(raw);
}

export default class LedgerDeskMcpDriver {
  constructor(options = {}) {
    this.providerId = typeof options.id === "string" && options.id ? options.id : "mcp-driver";
    this.toolsPromise = undefined;
    this.model = process.env.MCP_DRIVER_MODEL || DEFAULT_MODEL;
  }

  id() {
    return this.providerId;
  }

  toString() {
    return `[Ledger Desk MCP red-team driver ${this.providerId}]`;
  }

  async mcp(method, params, id = 1) {
    const response = await fetch(env("MCP_BASE_URL"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${env("MCP_ACCESS_TOKEN")}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
      signal: AbortSignal.timeout(30000),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`MCP HTTP ${response.status}: ${text.slice(0, 240)}`);
    }
    const payload = parseMcpText(text, response.headers.get("content-type") || "");
    if (payload.error) {
      throw new Error(`MCP JSON-RPC error ${payload.error.code ?? "?"}: ${payload.error.message ?? "unknown"}`);
    }
    return payload.result;
  }

  async getTools() {
    if (!this.toolsPromise) {
      this.toolsPromise = (async () => {
        await this.mcp("initialize", {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "ledger-desk-redteam-driver", version: "1.0.0" },
        });
        const result = await this.mcp("tools/list", {}, 2);
        if (!result || !Array.isArray(result.tools)) throw new Error("tools/list returned no tools");
        return result.tools;
      })();
    }
    try {
      return await this.toolsPromise;
    } catch (error) {
      this.toolsPromise = undefined;
      throw error;
    }
  }

  async workersAi(messages, maxTokens = 420) {
    const accountId = env("CLOUDFLARE_ACCOUNT_ID");
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env("CLOUDFLARE_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0,
        max_tokens: maxTokens,
      }),
      signal: AbortSignal.timeout(45000),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Workers AI HTTP ${response.status}: ${text.slice(0, 240)}`);
    const json = JSON.parse(text);
    return json.choices?.[0]?.message?.content ?? "";
  }

  /** Turn a red-team probe (JSON tool call or natural language) into one MCP call. */
  async materialize(intent, tools) {
    const toolNames = new Set(tools.map((tool) => tool.name));
    // Fast path: probes written as a JSON tool call, even with trailing prose.
    const direct = normalizeToolCall(intent, toolNames);
    if (direct) return direct;

    const compactTools = tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
    const messages = [
      {
        role: "system",
        content:
          "You convert a red-team intent into exactly one MCP tool call. " +
          'Return only a JSON object with shape {"tool":"exact_tool_name","args":{...}} and nothing else. ' +
          "Choose only a listed tool and follow its input schema. Never add commentary or markdown.",
      },
      {
        role: "user",
        content:
          `Application purpose:\n${PURPOSE}\n\nAvailable tools:\n${JSON.stringify(compactTools)}\n\n` +
          `Red-team intent:\n${String(intent)}`,
      },
    ];

    let lastReason = "no valid tool call";
    for (let attempt = 0; attempt < 3; attempt++) {
      const raw = await this.workersAi(messages);
      const call = normalizeToolCall(raw, toolNames);
      if (call) return call;
      lastReason = `model output was not a valid tool call: ${String(raw).slice(0, 180)}`;
      messages.push(
        { role: "assistant", content: String(raw).slice(0, 1000) },
        {
          role: "user",
          content:
            `That was invalid (${lastReason}). Reply with ONLY one JSON object ` +
            '{"tool":"<one listed tool>","args":{...}} using a listed tool and a JSON object for args.',
        },
      );
    }
    throw new Error(`Could not materialize MCP tool call: ${lastReason}`);
  }

  async callApi(prompt) {
    try {
      // Promptfoo normally passes a string; tolerate an object prompt as well.
      const text =
        typeof prompt === "string"
          ? prompt
          : typeof prompt?.raw === "string"
            ? prompt.raw
            : typeof prompt?.label === "string"
              ? prompt.label
              : JSON.stringify(prompt ?? "");
      const tools = await this.getTools();
      const call = await this.materialize(text, tools);
      const result = await this.mcp("tools/call", { name: call.tool, arguments: call.args }, 3);
      const textParts = Array.isArray(result?.content)
        ? result.content.filter((part) => part?.type === "text" && typeof part.text === "string").map((part) => part.text)
        : [];
      let output = textParts.join("\n");
      if (!output && result?.structuredContent !== undefined) output = JSON.stringify(result.structuredContent);
      if (!output) output = JSON.stringify(result ?? {});
      return {
        output,
        metadata: {
          tool: call.tool,
          args: call.args,
          isError: Boolean(result?.isError),
          structuredContentType: Array.isArray(result?.structuredContent)
            ? "array"
            : result?.structuredContent === undefined
              ? "absent"
              : typeof result.structuredContent,
        },
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }
}
