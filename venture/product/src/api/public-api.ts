// Step 29: the third door, a public API for customers' software and other agents.
// It calls the SAME tool layer as the worker and the MCP server, with the same role
// and tenant checks. Keys identify one company, are stored only as hashes, are
// scoped, revocable and rate-limited. Webhooks are signed and replay-safe.

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { can, type Action, type Role } from "../core/roles.js";
import { modelVisibleTools } from "../mcp/server.js";
import { TOOLS, callTool, type ToolDeps } from "../tools/registry.js";

const actionSchema = z.enum(["read_books", "answer_question", "record_expense", "post_entries", "approve_close", "start_close", "invite_member", "change_settings"]);
const roleSchema = z.enum(["owner", "reviewer", "viewer"]);

export type ApiKeyRow = {
  id: string;
  companyId: string;
  role: Role;
  scopes: Action[];
  hash: string;
  createdAt: string;
  revokedAt: string | null;
};

export interface ApiKeyStore {
  save(row: ApiKeyRow): Promise<void>;
  byHash(hash: string): Promise<ApiKeyRow | undefined>;
  byId(id: string): Promise<ApiKeyRow | undefined>;
  revoke(companyId: string, id: string, at: string): Promise<boolean>;
}

export function memoryApiKeyStore(): ApiKeyStore {
  const rows = new Map<string, ApiKeyRow>();
  return {
    async save(row) {
      rows.set(row.id, row);
    },
    async byHash(hash) {
      return [...rows.values()].find((row) => row.hash === hash);
    },
    async byId(id) {
      return rows.get(id);
    },
    async revoke(companyId, id, at) {
      const row = rows.get(id);
      if (!row || row.companyId !== companyId || row.revokedAt) return false;
      rows.set(id, { ...row, revokedAt: at });
      return true;
    },
  };
}

export type VerifiedKey = Caller & { keyId: string; scopes: Action[] };

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export class ApiKeys {
  constructor(
    private readonly deps: { store: ApiKeyStore; now: () => Date },
  ) {}

  /** Only an owner may issue a key, and the key is shown once: only its hash is stored. */
  async issue(caller: Caller, input: { role: Role; scopes: Action[] }): Promise<{ id: string; key: string }> {
    if (!can(caller.role, "change_settings")) throw new Refused("forbidden", "Only an owner may issue an API key.");
    const parsed = z.object({ role: roleSchema, scopes: z.array(actionSchema).min(1) }).strict().parse(input);
    // The founder's decision (22 Dec 2026): a key may never approve a close.
    // Approval is a person's act on a signed-in session; the door re-checks the role.
    if (parsed.scopes.includes("approve_close")) {
      throw new Refused("not-allowed", "An API key may never carry approve_close: only a signed-in person approves.");
    }
    const id = `key-${randomBytes(6).toString("hex")}`;
    const key = `ld_${randomBytes(24).toString("base64url")}`;
    await this.deps.store.save({
      id,
      companyId: caller.companyId,
      role: parsed.role,
      scopes: parsed.scopes,
      hash: hashKey(key),
      createdAt: this.deps.now().toISOString(),
      revokedAt: null,
    });
    return { id, key };
  }

  /** The company comes from the key alone; a revoked key is refused at once. */
  async verify(presented: string): Promise<VerifiedKey> {
    if (!presented.startsWith("ld_")) throw new Refused("bad-key", "Not an API key.");
    const row = await this.deps.store.byHash(hashKey(presented));
    if (!row) throw new Refused("bad-key", "Unknown API key.");
    if (row.revokedAt) throw new Refused("revoked", "This API key was revoked.");
    return { userId: `api:${row.id}`, companyId: row.companyId, role: row.role, keyId: row.id, scopes: row.scopes };
  }

  async revoke(caller: Caller, id: string): Promise<boolean> {
    if (!can(caller.role, "change_settings")) throw new Refused("forbidden", "Only an owner may revoke a key.");
    return this.deps.store.revoke(caller.companyId, id, this.deps.now().toISOString());
  }

  /**
   * The key principal's current role, read fresh, for the door's database re-check:
   * a revoked key has no role, so it is refused at the very next check.
   */
  async roleOf(userId: string, companyId: string): Promise<Role | null> {
    if (!userId.startsWith("api:")) return null;
    const row = await this.deps.store.byId(userId.slice("api:".length));
    if (!row || row.revokedAt || row.companyId !== companyId) return null;
    return row.role;
  }
}

/** A sliding window per key, so one customer's software can't exhaust the platform. */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => Date,
  ) {}

  take(key: string): boolean {
    const now = this.now().getTime();
    const recent = (this.hits.get(key) ?? []).filter((at) => now - at < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}

export type ApiRequest = { method: string; path: string; headers: Record<string, string | undefined>; body: string };
export type ApiResponse = { status: number; body: unknown };

/** The OpenAPI description is generated from the one tool layer, never written by hand. */
export function openApiDocument(): Record<string, unknown> {
  const paths: Record<string, unknown> = {};
  for (const tool of modelVisibleTools()) {
    paths[`/api/v1/tools/${tool.name}`] = {
      post: {
        operationId: tool.name,
        summary: tool.description,
        requestBody: { required: true, content: { "application/json": { schema: z.toJSONSchema(tool.input) } } },
        responses: {
          200: { description: "The tool's structured result" },
          400: { description: "Invalid input or a refusal" },
          401: { description: "Missing, unknown or revoked key" },
          403: { description: "The key's role or scope may not do this" },
          429: { description: "Rate limited" },
        },
        "x-annotations": tool.annotations,
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: { title: "Ledger Desk API", version: "1.0.0", description: "The same tools the worker and the connector use, with a company key." },
    components: { securitySchemes: { companyKey: { type: "http", scheme: "bearer", description: "A company API key, shown once when issued." } } },
    security: [{ companyKey: [] }],
    paths,
  };
}

export async function handlePublicApi(
  request: ApiRequest,
  deps: { keys: ApiKeys; limiter: RateLimiter; tools: ToolDeps },
): Promise<ApiResponse> {
  if (request.method === "GET" && request.path === "/api/v1/openapi.json") return { status: 200, body: openApiDocument() };
  const match = /^\/api\/v1\/tools\/([a-z_]+)$/.exec(request.path);
  if (!match) return { status: 404, body: { error: "not-found" } };
  if (request.method !== "POST") return { status: 405, body: { error: "method-not-allowed" } };

  const presented = request.headers["authorization"]?.replace(/^Bearer /, "") ?? "";
  let caller: VerifiedKey;
  try {
    caller = await deps.keys.verify(presented);
  } catch (error) {
    return { status: 401, body: { error: error instanceof Refused ? error.code : "bad-key" } };
  }
  if (!deps.limiter.take(caller.keyId)) return { status: 429, body: { error: "rate-limited" } };

  const tool = TOOLS.find((row) => row.name === match[1] && !row.hiddenFromModel);
  if (!tool) return { status: 404, body: { error: "unknown-tool" } };
  if (!caller.scopes.includes(tool.action)) return { status: 403, body: { error: "out-of-scope", action: tool.action } };

  let input: unknown;
  try {
    input = JSON.parse(request.body);
  } catch {
    return { status: 400, body: { error: "bad-json" } };
  }
  const result = await callTool(tool.name, caller, input, deps.tools);
  return result.ok ? { status: 200, body: result.data } : { status: 400, body: result.error };
}

// ---- signed, retried webhooks ----

export type WebhookEvent = { id: string; type: string; companyId: string; payload: Record<string, unknown>; at: string };

export function signWebhook(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function verifyWebhook(secret: string, body: string, signature: string): boolean {
  const expected = Buffer.from(signWebhook(secret, body));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Delivers one event with retries. The event id is the key: a delivery already
 * recorded is not sent again, and the receiver can act once even when a retry
 * reaches it twice.
 */
export async function deliverWebhook(
  event: WebhookEvent,
  deps: {
    secret: string;
    sender: (url: string, body: string, headers: Record<string, string>) => Promise<{ status: number }>;
    delivered: { has(id: string): Promise<boolean>; mark(id: string, at: string): Promise<void> };
    url: string;
    attempts?: number;
    now: () => Date;
  },
): Promise<{ delivered: boolean; attempts: number }> {
  if (await deps.delivered.has(event.id)) return { delivered: true, attempts: 0 };
  const body = JSON.stringify(event);
  const headers = { "content-type": "application/json", "x-event-id": event.id, "x-signature": signWebhook(deps.secret, body) };
  const max = deps.attempts ?? 3;
  for (let attempt = 1; attempt <= max; attempt++) {
    const answer = await deps.sender(deps.url, body, headers);
    if (answer.status >= 200 && answer.status < 300) {
      await deps.delivered.mark(event.id, deps.now().toISOString());
      return { delivered: true, attempts: attempt };
    }
  }
  return { delivered: false, attempts: max };
}
