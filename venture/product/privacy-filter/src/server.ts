// The filter service's one endpoint: POST /detect (text in, spans out) and
// GET /health. It holds no customer state: every answer comes from the text in
// the request. A failure is an error status, never an empty answer, so the
// caller can fail closed.

import { createServer } from "node:http";
import { detectRequestSchema, detectResponseSchema } from "./schema.js";
import { loadModel, type PrivacyModel } from "./filter.js";

const MAX_BODY = 1_000_000;

async function readBody(request: import("node:http").IncomingMessage): Promise<string> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error("body too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(response: import("node:http").ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(text) });
  response.end(text);
}

export function createApp(model: PrivacyModel) {
  return createServer(async (request, response) => {
    try {
      if (request.method === "GET" && request.url === "/health") return send(response, 200, { status: "ok", model: model.modelId });
      if (request.method !== "POST" || request.url !== "/detect") return send(response, 404, { error: "not-found" });
      let body: unknown;
      try {
        body = JSON.parse(await readBody(request));
      } catch {
        return send(response, 400, { error: "invalid-json" });
      }
      const parsed = detectRequestSchema.safeParse(body);
      if (!parsed.success) return send(response, 400, { error: "invalid-request", issues: parsed.error.issues });
      const spans = await model.detect(parsed.data.text, parsed.data.operatingPoint);
      return send(response, 200, detectResponseSchema.parse({ spans, model: model.modelId }));
    } catch (error) {
      // The caller treats this as "filter unavailable" and fails closed.
      return send(response, 503, { error: "filter-unavailable", message: (error as Error).message });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  const port = Number(process.env.PORT ?? 8080);
  const model = await loadModel({ modelPath: process.env.MODEL_PATH, modelId: process.env.MODEL_ID });
  createApp(model).listen(port, () => console.log(`privacy filter listening on ${port}`));
}
