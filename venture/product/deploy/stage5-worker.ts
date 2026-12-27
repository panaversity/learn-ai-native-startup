// Stage 5 (Option 2): the staging-only, read-only DEMO connector at /mcp.
// One long random key (the Worker secret DEMO_CONNECTOR_KEY, the founder's),
// one fixed made-up company as a viewer, read-only tools only, fail-closed
// outside staging. Everything else is stage 4's Worker.

import { handleMcp, type JsonRpcRequest } from "../src/mcp/server.js";
import { authenticateDemoConnector, DEMO_INSTRUCTIONS, READ_ONLY_TOOLS } from "../src/mcp/demo-connector.js";
import { createDemoWorld } from "../src/mcp/demo-world.js";
import stage4 from "./stage4-worker.js";

export { ConversationDO, CoordinatorDO } from "./stage2-worker.js";
export { MonthlyClose } from "./stage3-worker.js";

interface Env {
  APP_DATABASE_URL: string;
  DEMO_MODE?: string;
  DEMO_CONNECTOR_KEY?: string;
}

// One made-up world per isolate. It holds no real data.
let world: Promise<Awaited<ReturnType<typeof createDemoWorld>>> | null = null;
function demoWorld() {
  world ??= createDemoWorld();
  return world;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/mcp") {
      return (stage4 as { fetch(request: Request, env: unknown): Promise<Response> }).fetch(request, env);
    }
    if (request.method !== "POST") return new Response("method not allowed", { status: 405 });

    const auth = authenticateDemoConnector({
      authorization: request.headers.get("authorization"),
      key: env.DEMO_CONNECTOR_KEY,
      demoMode: env.DEMO_MODE,
    });
    if (!auth.ok) return Response.json({ error: auth.code, message: auth.message }, { status: auth.status });

    let rpc: JsonRpcRequest;
    try {
      rpc = (await request.json()) as JsonRpcRequest;
    } catch {
      return Response.json({ error: "bad-json" }, { status: 400 });
    }

    const response = await handleMcp(rpc, {
      tokenForRequest: () => "demo-connector",
      callerForToken: async () => auth.caller,
      tools: await demoWorld(),
      toolFilter: (name) => READ_ONLY_TOOLS.includes(name),
      instructions: DEMO_INSTRUCTIONS,
      newCorrelationId: () => crypto.randomUUID(),
      // The log holds the company, the tool and a correlation id. Never the contents.
      log: (row) => console.log(JSON.stringify({ companyId: row.companyId, tool: row.tool, correlationId: row.correlationId })),
    });
    return response ? Response.json(response) : new Response(null, { status: 202 });
  },
};
