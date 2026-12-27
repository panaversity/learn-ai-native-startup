// The durable AI Worker on Pi Durable, one Durable Object per conversation:
//   company:<companyId>:conversation:<conversationId>
//
// Every API here is from the installed packages (pi-durable 1.8.0 README and
// .d.ts files): openDurableObjectSqliteStorage(ctx.storage), Harness.onWake,
// harness.wake()/resume(), and the alarm pattern from its "Sleeping and Waking Up".
// This shell needs the Cloudflare runtime; it is NOT run by the Node test suite
// (test/pi-harness.test.ts runs the same PiLedger on the real Pi Harness).

import { DurableObject } from "cloudflare:workers";
import { createModels } from "@earendil-works/pi-ai/models";
import { anthropicProvider } from "@earendil-works/pi-ai/providers/anthropic";
import { googleProvider } from "@earendil-works/pi-ai/providers/google";
import { openaiProvider } from "@earendil-works/pi-ai/providers/openai";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import { openDurableObjectSqliteStorage } from "@earendil-works/pi-durable/storage/sqlite/cloudflare";
import { CaseFile } from "../src/casefile/case-file.js";
import { neonCaseFileStore } from "../src/casefile/neon-store.js";
import type { Caller } from "../src/core/context.js";
import { Refused } from "../src/core/errors.js";
import { nativeNeonAdapter } from "../src/dsor/adapters/native-neon.js";
import { Door } from "../src/dsor/door.js";
import { neonDoorStores } from "../src/dsor/neon-stores.js";
import { resolveCaller, type Session } from "../src/tenant/module.js";
import { ledgerDashboardData } from "../src/dashboard/ledger-data.js";
import { ApprovalService } from "../src/worker/approvals.js";
import { neonApprovalStore } from "../src/worker/neon-approval-store.js";
import { PiLedger, type PiLedgerDeps } from "../src/worker/pi-runtime.js";
import { ruleVersionsForAction } from "../src/worker/ksor.js";
import type { ToolDeps } from "../src/tools/registry.js";
import { tenantServices } from "../src/tools/tenant-services.js";
import { workersAiEmbedder, type WorkersAiBinding } from "../src/search/embedder.js";

export interface Env {
  LEDGER_CONVERSATIONS: DurableObjectNamespace;
  RECEIPTS: R2Bucket;
  APP_DATABASE_URL: string;
  APPROVAL_LINK_SECRET: string;
  APPROVAL_BASE_URL?: string;
  APPROVAL_THRESHOLD_MINOR?: string;
  MODEL_PROVIDER?: string;
  MODEL_ID?: string;
  DEMO_MODE?: string;
  /** Workers AI, for bge-m3 embeddings (step 32). */
  AI?: WorkersAiBinding;
  /** The founder's chosen similarity threshold; unset keeps `search_documents` off. */
  SEARCH_THRESHOLD?: string;
}

const SESSIONS: Record<string, Session> = {
  "demo-a-owner": { userId: "user-a-owner", companyId: "company-a" },
  "demo-a-reviewer": { userId: "reviewer-a", companyId: "company-a" },
  "demo-b-owner": { userId: "user-b-owner", companyId: "company-b" },
};

function demoSession(env: Env, token: string | null): Session | null {
  if (env.DEMO_MODE !== "staging") {
    throw new Refused("demo-disabled", "The seeded demo sessions exist only in staging; production uses Better Auth.");
  }
  return token ? (SESSIONS[token] ?? null) : null;
}

function companyFromName(name: string | undefined): { companyId: string; conversationId: string } {
  const match = name?.match(/^company:([a-z0-9][a-z0-9-]{0,62}):conversation:([A-Za-z0-9_-]{1,128})$/);
  if (!match) throw new Refused("bad-object-name", "This object is not named company:<companyId>:conversation:<conversationId>.");
  return { companyId: match[1], conversationId: match[2] };
}

/** One short-lived Neon transaction per operation; the company is set before any query. */
function neonClient(connectionString: string) {
  return {
    async transaction<T>(companyId: string, fn: (query: { query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }) => Promise<T>): Promise<T> {
      const { Client } = await import("@neondatabase/serverless");
      const db = new Client({ connectionString });
      await db.connect();
      try {
        await db.query("begin");
        await db.query("select set_config('app.company_id', $1, true)", [companyId]);
        const result = await fn({ query: (text, params) => db.query(text, params) as never });
        await db.query("commit");
        return result;
      } catch (error) {
        await db.query("rollback");
        throw error;
      } finally {
        await db.end();
      }
    },
    /** A plain query with no company set: used only for the shared knowledge read (step 32). */
    async query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> {
      const { Client } = await import("@neondatabase/serverless");
      const db = new Client({ connectionString });
      await db.connect();
      try {
        const result = await db.query(text, params);
        return { rows: result.rows as Record<string, unknown>[] };
      } finally {
        await db.end();
      }
    },
  };
}

function modelsFor(env: Env) {
  const models = createModels();
  // Deploy-time wiring: each provider reads its key from the Worker's environment.
  // Verified only when a real key is present on the deployment.
  switch (env.MODEL_PROVIDER) {
    case "google":
      models.setProvider(googleProvider());
      break;
    case "openrouter":
      models.setProvider(openrouterProvider());
      break;
    case "anthropic":
      models.setProvider(anthropicProvider());
      break;
    case "openai":
    case undefined:
      models.setProvider(openaiProvider());
      break;
    default:
      throw new Error(`No provider installed for ${env.MODEL_PROVIDER}.`);
  }
  return models;
}

export class LedgerConversationDO extends DurableObject<Env> {
  #ledger: PiLedger | undefined;
  #opening: Promise<PiLedger> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      // A fallback before anything can throw: an object whose open fails is started again.
      const fallback = Date.now() + 60_000;
      const current = await ctx.storage.getAlarm();
      if (current === null || current > fallback) await ctx.storage.setAlarm(fallback);
      this.#opening = this.#open();
      this.#ledger = await this.#opening;
    });
  }

  async #open(): Promise<PiLedger> {
    const { companyId } = companyFromName(this.ctx.id.name);
    const storage = await openDurableObjectSqliteStorage(this.ctx.storage);
    const ledger = await PiLedger.open(storage, this.depsFor(companyId));
    await this.arm(ledger.wake());
    ledger.resume(); // work a lost instance left, and due sleeps
    return ledger;
  }

  /** The model catalog for this deployment. Overridden in tests; never by input. */
  protected modelsFor(): ReturnType<typeof createModels> {
    return modelsFor(this.env);
  }

  /** Which model this conversation runs with, from settings. */
  protected modelRef(): { provider: string; modelId: string } {
    return { provider: this.env.MODEL_PROVIDER ?? "openai", modelId: this.env.MODEL_ID ?? "gpt-5" };
  }

  /** The door, case file and approvals for one caller. Overridden in tests. */
  protected toolDepsFor(_caller: Caller, now: () => Date): ToolDeps {
    const env = this.env;
    const c = neonClient(env.APP_DATABASE_URL);
    const stores = neonDoorStores(c);
    const port = nativeNeonAdapter(c);
    const memberships = {
      async roleOf(userId: string, companyId2: string) {
        return c.transaction(companyId2, async (query) => {
          const { rows } = await query.query("select role from memberships where user_id = $1", [userId]);
          const role = rows[0]?.role;
          return role === "owner" || role === "reviewer" || role === "viewer" ? role : null;
        });
      },
      async remove() {
        throw new Error("Removing members is Better Auth's job.");
      },
    };
    const door = new Door({
      port,
      adapterFor: () => port,
      memberships,
      rules: { approvalThresholdMinor: BigInt(env.APPROVAL_THRESHOLD_MINOR ?? "100000") },
      ksor: { versionsFor: ruleVersionsForAction },
      ...stores,
      now,
    });
    const caseFile = new CaseFile(neonCaseFileStore(c), now);
    // Steps 32/33/39: the registry's skills and search services are built from
    // the same Neon client as the door, and skill approvals are written to the
    // compliance audit log. Search stays off unless the founder has set a
    // threshold and the AI binding is present; there is no guessed default.
    const threshold = env.SEARCH_THRESHOLD === undefined || env.SEARCH_THRESHOLD.trim() === "" ? undefined : Number(env.SEARCH_THRESHOLD);
    const services = tenantServices({
      sql: c,
      now,
      ...(env.AI ? { embedder: workersAiEmbedder(env.AI) } : {}),
      ...(threshold !== undefined ? { searchThreshold: threshold } : {}),
    });
    return {
      door,
      caseFile,
      approvals: new ApprovalService({ secret: env.APPROVAL_LINK_SECRET, store: neonApprovalStore(c), memberships, now }),
      now,
      skills: services.skills,
      ...(services.search ? { search: services.search } : {}),
      // Step 38: the dashboard's data port. The door, the case file and the signed-in
      // person's own company; no usage store is wired here yet, so cost says
      // "not available" rather than a made-up number.
      dashboard: {
        data: ledgerDashboardData({ caseFile, door, now }),
        companyName: async (companyId2: string) =>
          c.transaction(companyId2, async (query) => {
            const { rows } = await query.query("select name from organization where id = $1", [companyId2]);
            return rows[0]?.name ?? "Your company";
          }),
      },
    };
  }

  protected depsFor(companyId: string): PiLedgerDeps {
    const now = () => new Date();
    return {
      companyId,
      models: this.modelsFor(),
      model: this.modelRef(),
      now,
      callerFor: async (userId, companyId2) => {
        const c = neonClient(this.env.APP_DATABASE_URL);
        const role = await c.transaction(companyId2, async (query) => {
          const { rows } = await query.query("select role from memberships where user_id = $1", [userId]);
          return rows[0]?.role;
        });
        if (role !== "owner" && role !== "reviewer" && role !== "viewer") throw new Refused("not-a-member", "Not a member of this company.");
        return { userId, companyId: companyId2, role };
      },
      toolsFor: (caller: Caller) => this.toolDepsFor(caller, now),
      ...(this.env.RECEIPTS ? { receipts: { put: (key: string, content: string) => this.env.RECEIPTS.put(key, content) } } : {}),
      onWake: (wake) => void this.arm(wake),
    };
  }

  /** Who is calling, from the verified session. Overridden in tests; never from input. */
  protected async callerFor(request: Request, companyId: string): Promise<Caller> {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
    const session = demoSession(this.env, token);
    const c = neonClient(this.env.APP_DATABASE_URL);
    const memberships = {
      async roleOf(userId: string, companyId2: string) {
        return c.transaction(companyId2, async (query) => {
          const { rows } = await query.query("select role from memberships where user_id = $1", [userId]);
          const role = rows[0]?.role;
          return role === "owner" || role === "reviewer" || role === "viewer" ? role : null;
        });
      },
      async remove() {
        throw new Error("Removing members is Better Auth's job.");
      },
    };
    // The company comes from the session; each membership read sets it on its own transaction.
    const caller = await resolveCaller(session, memberships, { setCompany: async () => undefined });
    if (caller.companyId !== companyId) throw new Refused("wrong-company", "This conversation belongs to another company.");
    return caller;
  }

  protected async ready(): Promise<PiLedger> {
    if (this.#ledger) return this.#ledger;
    this.#opening ??= this.#open();
    this.#ledger = await this.#opening;
    return this.#ledger;
  }

  override async alarm(): Promise<void> {
    const ledger = await this.ready();
    await this.arm({ ...ledger.wake(), active: true });
    ledger.resume(); // due sleeps and work a lost instance left
  }

  protected async arm(wake: { active: boolean; at?: number }): Promise<void> {
    const heartbeat = wake.active ? Date.now() + 60_000 : undefined;
    const at = heartbeat === undefined || wake.at === undefined ? (heartbeat ?? wake.at) : Math.min(heartbeat, wake.at);
    if (at === undefined) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(at);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const { companyId } = companyFromName(this.ctx.id.name);

    try {
      if (url.pathname === "/health") return Response.json({ status: "ok", object: this.ctx.id.name });

      const caller = await this.callerFor(request, companyId);

      const ledger = await this.ready();

      if (url.pathname === "/message" && request.method === "POST") {
        const body = (await request.json()) as { text?: string; messageId?: string; receipt?: { name: string; content: string } };
        if (!body.messageId) throw new Refused("message-id-required", "Send a messageId; the same id twice is the same message.");
        await ledger.submit(body.messageId, caller, String(body.text ?? ""), body.receipt);
        return Response.json({ accepted: true });
      }

      if (url.pathname === "/approval-link" && request.method === "POST") {
        const body = (await request.json()) as { intentId?: string; reviewerUserId?: string };
        if (caller.role !== "owner") throw new Refused("forbidden", "Only an owner asks for an approval link.");
        // The checked mint: the named reviewer must be a member who may approve,
        // and the intent must belong to this company (never another's).
        const link = await ledger.approvals.mintFor(caller.userId, companyId, String(body.intentId), String(body.reviewerUserId));
        return Response.json({ token: link, url: `${this.env.APPROVAL_BASE_URL ?? ""}?token=${encodeURIComponent(link)}` });
      }

      if (url.pathname === "/approval" && request.method === "POST") {
        const body = (await request.json()) as { token?: string; decision?: "approved" | "rejected" };
        const result = await ledger.decideApproval(String(body.token), body.decision === "rejected" ? "rejected" : "approved", caller.userId);
        return Response.json(result);
      }

      if (url.pathname === "/usage" && request.method === "GET") {
        return Response.json(await ledger.usage());
      }

      return new Response("not found", { status: 404 });
    } catch (error) {
      // A refusal is ours and safe to show. Anything else stays internal: raw library
      // or database error text is never returned at the HTTP boundary.
      if (error instanceof Refused) return Response.json({ error: error.code, message: error.message }, { status: 403 });
      return Response.json({ error: "exception", message: "Something went wrong." }, { status: 500 });
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return Response.json({ status: "ok" });
    // The Worker routes one conversation per object; the name is built from the
    // signed-in caller in a real request, never from a request body.
    const companyId = url.searchParams.get("company") ?? "";
    const conversationId = url.searchParams.get("conversation") ?? "root";
    if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(companyId)) return Response.json({ error: "company-required" }, { status: 400 });
    const id = env.LEDGER_CONVERSATIONS.idFromName(`company:${companyId}:conversation:${conversationId}`);
    return env.LEDGER_CONVERSATIONS.get(id).fetch(request);
  },
};
