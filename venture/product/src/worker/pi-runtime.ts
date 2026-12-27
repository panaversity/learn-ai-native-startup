// The real Pi Durable harness around the existing conversation, tools and door.
//
// Every API used here was read from the installed package first
// (node_modules/@earendil-works/pi-durable/README.md and its .d.ts files), never
// guessed: Harness.open, root/submit/commit, defineDoc, defineSignal, defineTool,
// defineExtension, hook(ToolTask). The Durable Object shell is deploy/pi-worker.ts.

import type { Context } from "@earendil-works/chord/context";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { createHash } from "node:crypto";
import type { Models } from "@earendil-works/pi-ai/models";
import {
  Harness,
  ToolTask,
  createRegistry,
  defineDoc,
  defineExtension,
  defineSignal,
  defineTool as definePiTool,
  hook,
  section,
  type Harness as HarnessType,
  type Storage,
  type ToolRegistration,
} from "@earendil-works/pi-durable";
import { obj, oneOf, str } from "@earendil-works/pi-schema";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import type { Role } from "../core/roles.js";
import { can } from "../core/roles.js";
import { TOOLS, callTool, type ToolDeps } from "../tools/registry.js";
import { INSTRUCTIONS, INSTRUCTIONS_VERSION } from "./instructions.js";
import { renderAdmittedRules } from "./ksor.js";

/** Who is calling, committed with the input. Written only from the verified token. */
export const LedgerCaller = defineDoc<{ companyId: string; userId: string; role: Role }>({
  kind: "ledger.caller",
  version: 1,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({ companyId: "", userId: "", role: "viewer" }),
  checkpointWhen: () => false,
});

/** The entries waiting behind a signed approval link, by intent id. */
export const LedgerPending = defineDoc<{
  pending: Record<string, { entries: Array<{ date: string; description: string; amountMinor: string; currency: string; category: string }>; askedAt: string }>;
}>({
  kind: "ledger.pending",
  version: 1,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({ pending: {} }),
  checkpointWhen: () => false,
});

/** The receipt the host kept for this conversation: its true hash, never the model's. */
export const LedgerReceipt = defineDoc<{ sha256: string; key: string }>({
  kind: "ledger.receipt",
  version: 1,
  scope: "conversation",
  history: "latest",
  fork: "initial",
  initial: () => ({ sha256: "", key: "" }),
  checkpointWhen: () => false,
});

/** The reviewer's decision, delivered to a parked call. One wait per key. */
export const LedgerApproval = defineSignal({
  name: "ledger.approval",
  version: 1,
  schema: obj({ decision: oneOf(["approved", "rejected"]), by: str() }),
});

const LEDGER_TOOLS = new Set(TOOLS.map((tool) => tool.name));

export type PiLedgerDeps = {
  /** From the Durable Object's name; never from input or the model. */
  companyId: string;
  models: Models;
  /** The provider/model this conversation runs with (from settings, not from input). */
  model: { provider: string; modelId: string };
  /** The host assembles the door, case file and approval service for this caller. */
  toolsFor: (caller: Caller) => ToolDeps;
  /** The tenant module: resolves who signed in, in which company, with which role. */
  callerFor: (userId: string, companyId: string) => Promise<Caller>;
  /** Where a receipt is kept as evidence (R2 in the deployment); the key is the company's and the hash. */
  receipts?: { put(key: string, content: string): Promise<void> };
  /** A Durable Object host arms its alarm from this instead of keeping a timer. */
  onWake?: (wake: { active: boolean; at?: number }) => void;
  now?: () => Date;
};

export type DecideResult =
  | { status: "posted"; intentId: string; outcome: string }
  | { status: "rejected" | "expired" | "nothing-pending"; intentId?: string };

/**
 * One conversation, one Durable Object. The Harness owns durability; the existing
 * registry tools and the governed door do the business work.
 */
export class PiLedger {
  private constructor(
    private readonly harness: HarnessType,
    private readonly root: Awaited<ReturnType<HarnessType["root"]>>,
    private readonly deps: PiLedgerDeps,
  ) {}

  static async open(storage: Storage, deps: PiLedgerDeps, context: Context = BACKGROUND_CONTEXT): Promise<PiLedger> {
    const registry = createRegistry();
    registry.install(ledgerExtension(deps));

    const harness = await Harness.open(storage, { models: deps.models, registry, ...(deps.onWake ? { onWake: deps.onWake } : {}) }, context);
    const root = await harness.root(context, {
      agent: {
        model: deps.model,
        instructions: INSTRUCTIONS,
      },
    });
    return new PiLedger(harness, root, deps);
  }

  /** Submit one message. The request id makes a repeated delivery the same input. */
  async submit(requestId: string, caller: Caller, text: string, receipt?: { name: string; content: string }): Promise<void> {
    if (caller.companyId !== this.deps.companyId) throw new Error("tenant-mismatch: the caller's company is not this conversation's company");
    const context = BACKGROUND_CONTEXT;

    // The caller is committed BEFORE the run; tools read it from committed state.
    await this.root.commit(async (tx) => {
      const doc = await tx.doc(LedgerCaller, this.root.id);
      doc.companyId = caller.companyId;
      doc.userId = caller.userId;
      doc.role = caller.role;
    }, context);

    const content = receipt ? `${text}\n\n[receipt: ${receipt.name}]\n${receipt.content}` : text;
    let stored = "";
    if (receipt) {
      // The receipt is evidence: its true hash is recorded by the host, before the model
      // can act on it, and the file is kept under the company's key when a store exists.
      const hash = createHash("sha256").update(receipt.content).digest("hex");
      const key = `company:${caller.companyId}:receipts:${hash}`;
      if (this.deps.receipts) await this.deps.receipts.put(key, receipt.content);
      await this.root.commit(async (tx) => {
        const doc = await tx.doc(LedgerReceipt, this.root.id);
        doc.sha256 = hash;
        doc.key = key;
      }, context);
      stored = `\n[receipt sha256: ${hash}; evidence key: ${key}]`;
    }
    await this.root.submit({ type: "input", content: content + stored, requestId }, context);
  }

  /**
   * The reviewer's signed link decided. Claim-once is ApprovalService's; the post
   * reuses the same idempotency key, so a replay can never post twice.
   */
  async decideApproval(token: string, decision: "approved" | "rejected", signedInUserId: string): Promise<DecideResult> {
    const context = BACKGROUND_CONTEXT;
    const deps = this.deps;
    let approval;
    try {
      approval = await deps.toolsFor({ userId: signedInUserId, companyId: deps.companyId, role: "viewer" }).approvals.decide(token, decision, signedInUserId);
    } catch (error) {
      if (error instanceof Error && error.message.includes("expired")) return { status: "expired" };
      throw error;
    }
    const caller = await this.harness.snapshot(LedgerCaller, this.root.id, context);
    if (!caller || caller.companyId !== deps.companyId) throw new Error("tenant-mismatch: no verified caller for this conversation");
    const pending = (await this.harness.snapshot(LedgerPending, this.root.id, context))?.pending[approval.intentId];

    if (decision === "rejected") {
      await this.recordDecision(approval.intentId, "rejected", context);
      await this.root.submit({ type: "input", content: `Approval rejected for ${approval.intentId}. Nothing was posted.`, requestId: `approval:${approval.intentId}:rejected` }, context);
      return { status: "rejected", intentId: approval.intentId };
    }
    if (!pending) {
      await this.root.submit({ type: "input", content: `Approval given for ${approval.intentId}, but no pending entries were found. Nothing was posted.`, requestId: `approval:${approval.intentId}:missing` }, context);
      return { status: "nothing-pending", intentId: approval.intentId };
    }

    // The approval is the REVIEWER's act, recorded as theirs; the post keeps the
    // owner's authority (a reviewer may approve but not post). The door re-reads
    // each role, so a removed reviewer is refused at the approve call.
    const reviewer = { userId: signedInUserId, companyId: deps.companyId, role: "viewer" as const };
    const approved = await deps.toolsFor(reviewer).door.execute(reviewer, { kind: "approve", intentId: approval.intentId }, `approve:${approval.intentId}`);
    if (approved.status === "refused") throw new Error(`The approval did not commit (${approved.code}).`);
    const tools = deps.toolsFor(caller);
    const outcome = await tools.door.execute(
      caller,
      { kind: "post_entries", entries: pending.entries.map((entry) => ({ ...entry, amountMinor: BigInt(entry.amountMinor) })) },
      approval.intentId,
    );
    await this.recordDecision(approval.intentId, `posted:${outcome.status}`, context);
    await this.root.submit({ type: "input", content: `Approval given for ${approval.intentId}; the post is ${outcome.status}.`, requestId: `approval:${approval.intentId}:approved` }, context);
    if (outcome.status !== "committed") throw new Error(`The post after approval is ${outcome.status}, not committed.`);
    return { status: "posted", intentId: approval.intentId, outcome: outcome.status };
  }

  private async recordDecision(intentId: string, outcome: string, context: Context): Promise<void> {
    await this.root.commit(async (tx) => {
      const doc = await tx.doc(LedgerPending, this.root.id);
      doc.pending[intentId] = { entries: [], askedAt: `${outcome} at ${(this.deps.now?.() ?? new Date()).toISOString()}` };
    }, context);
  }

  /** Deliver the reviewer's decision to a parked call, if one is waiting. */
  async signalApproval(taskId: Parameters<HarnessType["signal"]>[0], key: string, decision: "approved" | "rejected", by: string): Promise<string> {
    const result = await this.harness.signal(taskId, LedgerApproval, key, { decision, by }, BACKGROUND_CONTEXT);
    return result;
  }

  wake(): ReturnType<HarnessType["wake"]> {
    return this.harness.wake();
  }

  resume(): void {
    this.harness.resume();
  }

  waitForIdle(context: Context = BACKGROUND_CONTEXT): Promise<void> {
    return this.harness.waitForIdle(context);
  }

  usage(context: Context = BACKGROUND_CONTEXT) {
    return this.harness.usage(context);
  }

  close(context: Context = BACKGROUND_CONTEXT): Promise<void> {
    return this.harness.close(context);
  }

  get harnessHandle(): HarnessType {
    return this.harness;
  }

  get conversation(): Awaited<ReturnType<HarnessType["root"]>> {
    return this.root;
  }

  get conversationId(): string {
    return String(this.root.id);
  }
}

/** Every non-hidden registry tool, once, as a Pi tool. */
export function ledgerPiTools(deps: PiLedgerDeps): ToolRegistration[] {
  return TOOLS.filter((tool) => !tool.hiddenFromModel).map((tool) =>
    definePiTool({
      name: tool.name,
      description: tool.description,
      // The registry's Zod schema is the one definition; Pi validates against this JSON Schema.
      parameters: z.toJSONSchema(tool.input, { target: "draft-7", io: "input" }) as never,
      replay: "safe",
      execute: async (args, api, context) => {
        const caller = await api.snapshot(LedgerCaller, api.conversationId, context);
        if (!caller || caller.companyId !== deps.companyId) {
          return { output: [{ type: "text" as const, text: "No verified tenant for this conversation; nothing ran." }], isError: true };
        }
        if (!can(caller.role, tool.action)) {
          return { output: [{ type: "text" as const, text: `The ${caller.role} role may not ${tool.action}.` }], isError: true };
        }
        const me: Caller = { userId: caller.userId, companyId: caller.companyId, role: caller.role };
        const result = await callTool(tool.name, me, args, deps.toolsFor(me));
        if (!result.ok) {
          return { output: [{ type: "text" as const, text: `${result.error.code}: ${result.error.message} ${result.error.next}` }], isError: true };
        }
        const data = result.data as { status?: string; code?: string; message?: string };
        if (data.status === "refused" && data.code === "approval-required" && tool.name === "record_expense") {
          const input = args as { date: string; supplier: string; amount: string; currency: string; category: string; receiptSha256: string };
          const [whole, fraction = ""] = input.amount.split(".");
          const amountMinor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
          const intentId = `expense:${input.receiptSha256}`;
          await api.commit(async (tx) => {
            const doc = await tx.doc(LedgerPending, api.conversationId);
            doc.pending[intentId] = {
              entries: [{ date: input.date, description: input.supplier, amountMinor: amountMinor.toString(), currency: input.currency, category: input.category }],
              askedAt: new Date(api.now()).toISOString(),
            };
          }, context);
        }
        return { output: [{ type: "text" as const, text: JSON.stringify(result.data) }], structuredOutput: result.data as never };
      },
    }),
  );
}

/** The tenant gate and the instructions section, as one extension. */
export function ledgerExtension(deps: PiLedgerDeps) {
  return defineExtension({
    name: "ledger-desk",
    tools: ledgerPiTools(deps),
    // Only admitted rules (stable, approved), each with its document id and version.
    sections: [section("ksor-rules", () => renderAdmittedRules())],
    hooks: [
      hook(ToolTask, {
        beforeTool: async (call, api, context) => {
          if (!LEDGER_TOOLS.has(call.name)) return undefined;
          const caller = await api.snapshot(LedgerCaller, api.conversationId, context);
          if (!caller || caller.companyId !== deps.companyId) {
            return { block: "No verified tenant for this conversation: the company comes from the signed-in caller, never from the model." };
          }
          if (call.name === "record_expense") {
            // The receipt's hash is the host's record of the file, never the model's claim.
            const receipt = await api.snapshot(LedgerReceipt, api.conversationId, context);
            if (receipt?.sha256) return { arguments: { ...call.arguments, receiptSha256: receipt.sha256 } };
          }
          return undefined;
        },
      }),
    ],
  });
}

export const PI_INSTRUCTIONS_VERSION = INSTRUCTIONS_VERSION;
