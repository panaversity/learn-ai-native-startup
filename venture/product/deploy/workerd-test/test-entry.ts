// The workerd test entry: the REAL Durable Object shell (deploy/pi-worker.ts) with
// a faux model and a test ledger port on the DO's own durable storage, so a real
// workerd runtime can run it with no key and no database. Only the outer
// dependencies are swapped; the DO, Pi Harness, SQLite storage, alarms, tools, door
// and tenant gate are the real ones.

import { createHash } from "node:crypto";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { createModels } from "@earendil-works/pi-ai/models";
import { fauxAssistantMessage, fauxProvider, fauxToolCall, type FauxResponseStep } from "@earendil-works/pi-ai/providers/faux";
import { CaseFile } from "../../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../../src/casefile/store.js";
import type { Caller } from "../../src/core/context.js";
import { Refused } from "../../src/core/errors.js";
import { Door, memoryDoorStores } from "../../src/dsor/door.js";
import type { EntryInput, LedgerPort } from "../../src/dsor/port.js";
import type { ToolDeps } from "../../src/tools/registry.js";
import { ApprovalService, memoryApprovalStore } from "../../src/worker/approvals.js";
import { LedgerPending } from "../../src/worker/pi-runtime.js";
import { LedgerConversationDO as Base } from "../pi-worker.js";

const faux = fauxProvider();
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const now = () => new Date();

/**
 * A test port that keeps its record in the Durable Object's storage, so a real
 * process kill cannot forget what it already did: a replayed call finds its key.
 */
function durablePort(storage: DurableObjectStorage): LedgerPort {
  return {
    async listAccounts() {
      return [];
    },
    async listTransactions() {
      return [];
    },
    async attachDocument() {},
    async closePeriod() {},
    async postEntries(ctx: Caller, entries: EntryInput[], idempotencyKey: string) {
      const key = `post:${ctx.companyId}:${idempotencyKey}`;
      const done = await storage.get<string[]>(key);
      if (done) return { postedIds: done };
      const ids = entries.map((_entry, index) => `${key}:${index}`);
      await storage.put(key, ids); // saved BEFORE the reply can be lost
      const rows = (await storage.get<Array<Record<string, unknown>>>("posted-rows")) ?? [];
      rows.push(...entries.map((entry) => ({ ...entry, amountMinor: String(entry.amountMinor), companyId: ctx.companyId })));
      await storage.put("posted-rows", rows);
      return { postedIds: ids };
    },
  };
}

const CALLERS: Record<string, Caller> = {
  "demo-a-owner": { userId: "owner-a", companyId: "company-a", role: "owner" },
  "demo-a-reviewer": { userId: "reviewer-a", companyId: "company-a", role: "reviewer" },
  "demo-a-viewer": { userId: "viewer-a", companyId: "company-a", role: "viewer" },
  "demo-b-owner": { userId: "owner-b", companyId: "company-b", role: "owner" },
};

function expenseCall(tag: string, amount: string) {
  return fauxToolCall("record_expense", {
    supplier: `SUPPLIER-${tag}`,
    date: "2026-12-20",
    amount,
    currency: "PKR",
    category: "supplies",
    receiptSha256: sha(tag),
  });
}

/** A named scenario, so the driver over HTTP never has to build Pi objects. */
function responsesFor(scenario: string, tag: string): FauxResponseStep[] {
  switch (scenario) {
    case "expense":
      return [fauxAssistantMessage([expenseCall(tag, "10.00")], { stopReason: "toolUse" }), fauxAssistantMessage("Recorded.")];
    case "big":
      return [fauxAssistantMessage([expenseCall(tag, "2000.00")], { stopReason: "toolUse" }), fauxAssistantMessage("Over the limit.")];
    case "two":
      return [
        fauxAssistantMessage([expenseCall("t1", "10.00")], { stopReason: "toolUse" }),
        fauxAssistantMessage("one"),
        fauxAssistantMessage([expenseCall("t2", "20.00")], { stopReason: "toolUse" }),
        fauxAssistantMessage("two"),
      ];
    case "smuggle":
      return [
        fauxAssistantMessage([fauxToolCall("record_expense", { supplier: "X", date: "2026-12-20", amount: "1.00", currency: "PKR", category: "x", receiptSha256: sha(tag), companyId: "company-b" })], { stopReason: "toolUse" }),
        fauxAssistantMessage("That call was invalid."),
      ];
    case "crash":
      return [
        fauxAssistantMessage([expenseCall(tag, "11.00")], { stopReason: "toolUse" }),
        async () => {
          await new Promise((resolve) => setTimeout(resolve, 10_000));
          return fauxAssistantMessage("slow done");
        },
      ];
    case "after-crash":
      return [fauxAssistantMessage("resumed and finished")];
    default:
      return [fauxAssistantMessage("Hello from the durable worker.")];
  }
}

type PerObject = { tools: ToolDeps; port: LedgerPort; decisions: Array<{ outcome: string; code?: string; action: string }> };

export class LedgerConversationDO extends Base {
  #state: PerObject | undefined;

  #perObject(): PerObject {
    if (this.#state) return this.#state;
    const storage = this.ctx.storage;
    const events: string[] = [];
    const stores = memoryDoorStores(events);
    const port = durablePort(storage);
    const memberships = stores.memberships([
      { userId: "owner-a", companyId: "company-a", role: "owner" },
      { userId: "reviewer-a", companyId: "company-a", role: "reviewer" },
      { userId: "viewer-a", companyId: "company-a", role: "viewer" },
      { userId: "owner-b", companyId: "company-b", role: "owner" },
    ]);
    const decisions = stores.decisions();
    const tools: ToolDeps = {
      door: new Door({
        port,
        adapterFor: () => port,
        memberships,
        rules: stores.rules({ approvalThresholdMinor: 100_000n }),
        approvals: stores.approvals(),
        idempotency: stores.idempotency(),
        decisions,
        intents: stores.intents(),
        evidence: stores.evidence(),
        now,
      }),
      caseFile: new CaseFile(memoryCaseFileStore(), now),
      approvals: new ApprovalService({ secret: this.env.APPROVAL_LINK_SECRET, store: memoryApprovalStore(), memberships, now }),
      now,
    };
    this.#state = { tools, port, decisions: decisions.rows };
    return this.#state;
  }

  protected override modelsFor() {
    const models = createModels();
    models.setProvider(faux.provider);
    return models;
  }

  protected override modelRef() {
    return { provider: "faux", modelId: faux.getModel().id };
  }

  protected override toolDepsFor() {
    return this.#perObject().tools;
  }

  protected override async callerFor(request: Request, companyId: string): Promise<Caller> {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const caller = CALLERS[token];
    if (!caller) throw new Refused("not-signed-in", "No demo session for that token.");
    if (caller.companyId !== companyId) throw new Refused("wrong-company", "This conversation belongs to another company.");
    return caller;
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/test/script" && request.method === "POST") {
      const body = (await request.json()) as { scenario?: string; tag?: string };
      faux.setResponses(responsesFor(body.scenario ?? "plain", body.tag ?? "default"));
      return Response.json({ scenario: body.scenario ?? "plain" });
    }

    if (url.pathname === "/test/wait") {
      const ledger = await this.ready();
      await ledger.waitForIdle();
      return Response.json({ done: true });
    }

    if (url.pathname === "/test/state") {
      const ledger = await this.ready();
      const pending = await ledger.harnessHandle.snapshot(LedgerPending, ledger.conversation.id, BACKGROUND_CONTEXT);
      const posted = (await this.ctx.storage.get<Array<Record<string, unknown>>>("posted-rows")) ?? [];
      return Response.json({
        posted: posted.map((entry) => ({ description: entry.description, amountMinor: entry.amountMinor })),
        decisions: this.#perObject().decisions.map((row) => ({ outcome: row.outcome, code: row.code ?? null, action: row.action })),
        pendingKeys: Object.keys(pending?.pending ?? {}),
      });
    }

    if (url.pathname === "/test/transcript") {
      const ledger = await this.ready();
      const page = await ledger.conversation.entries({ order: "ascending" }, 100, undefined, BACKGROUND_CONTEXT);
      return Response.json(
        page.items.map((entry) => {
          const message = entry.model?.[0] as { role?: string; toolName?: string; isError?: boolean; content?: unknown } | undefined;
          const text = typeof message?.content === "string" ? message.content : Array.isArray(message?.content) ? message.content.map((part) => (part as { text?: string }).text ?? "").join(" ") : "";
          return { kind: entry.kind, role: message?.role ?? null, toolName: message?.toolName ?? null, isError: message?.isError ?? null, text: text.slice(0, 400) };
        }),
      );
    }

    return super.fetch(request);
  }
}

export default {
  async fetch(request: Request, env: { LEDGER_CONVERSATIONS: DurableObjectNamespace }): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return Response.json({ status: "ok" });
    const companyId = url.searchParams.get("company") ?? "";
    const conversationId = url.searchParams.get("conversation") ?? "root";
    if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(companyId)) return Response.json({ error: "company-required" }, { status: 400 });
    const id = env.LEDGER_CONVERSATIONS.idFromName(`company:${companyId}:conversation:${conversationId}`);
    return env.LEDGER_CONVERSATIONS.get(id).fetch(request);
  },
};
