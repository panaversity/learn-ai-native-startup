import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { can, type Action, type Role } from "../core/roles.js";
import type { MembershipStore } from "../tenant/memberships.js";
import { memoryMemberships, type Membership } from "../tenant/memberships.js";
import type { AccountRow, LedgerPort, TransactionRow } from "./port.js";

const entrySchema = z
  .object({
    date: z.string(),
    description: z.string(),
    amountMinor: z.bigint(),
    currency: z.string(),
    category: z.string(),
  })
  .strict();

// Strict objects: a company id in a command is refused, not ignored.
export const commandSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("post_entries"), entries: z.array(entrySchema).min(1) }).strict(),
  z.object({ kind: z.literal("close_period"), period: z.string() }).strict(),
  z.object({ kind: z.literal("approve"), intentId: z.string() }).strict(),
]);
export type Command = z.infer<typeof commandSchema>;

/** How long an approval stays valid after it is requested. */
export const APPROVAL_TTL_MS = 7 * 24 * 3600 * 1000;

/**
 * What the approval is FOR: a hash of the exact entries (bigint written exactly,
 * order kept). An approval granted for one command can never authorise another.
 */
export function commandHash(entries: z.infer<typeof entrySchema>[]): string {
  const canonical = JSON.stringify(entries, (_key, value: unknown) => (typeof value === "bigint" ? `${value}n` : value));
  return createHash("sha256").update(canonical).digest("hex");
}

export type DoorOutcome =
  | { status: "committed"; evidenceId: string; result: unknown }
  | { status: "refused"; code: string; reason: string; decisionId: string }
  | { status: "outcome_unknown"; intentId: string };

export type DecisionRow = {
  id: string;
  companyId: string;
  userId: string;
  action: string;
  outcome: "allowed" | "refused";
  code?: string;
  ksorVersions: string[];
  at: string;
};
export type IntentRow = { id: string; companyId: string; action: string; key: string; at: string };
export type EvidenceRow = { id: string; companyId: string; intentId: string | null; summary: string; at: string };

export type DoorDeps = {
  port: LedgerPort;
  adapterFor: (companyId: string) => LedgerPort;
  memberships: MembershipStore;
  rules: { approvalThresholdMinor: bigint };
  /** The admitted KSoR versions this decision relies on, by action. Empty when none. */
  ksor?: { versionsFor(action: string): string[] };
  approvals: {
    add(companyId: string, intentId: string, by: string): Promise<void>;
    has(companyId: string, intentId: string): Promise<boolean>;
    /** Claims an intent for approval exactly once; false if it was claimed before. */
    claim(companyId: string, intentId: string): Promise<boolean>;
    /** Records what an approval would authorise; the FIRST binding wins. */
    request(companyId: string, intentId: string, commandHash: string, expiresAt: string): Promise<void>;
    /** Consumes the approval for this exact command, once. Anything else is refused. */
    consume(companyId: string, intentId: string, commandHash: string, now: Date): Promise<"ok" | "not-approved" | "not-bound" | "already-used" | "changed-command" | "expired">;
  };
  idempotency: {
    claim(companyId: string, key: string): Promise<"new" | "done">;
    complete(companyId: string, key: string, result: { result: unknown; evidenceId: string }): Promise<void>;
    result(companyId: string, key: string): Promise<{ result: unknown; evidenceId: string } | undefined>;
  };
  decisions: { append(row: DecisionRow): Promise<void> };
  intents: { append(row: IntentRow): Promise<IntentRow> };
  evidence: { append(row: EvidenceRow): Promise<EvidenceRow> };
  now: () => Date;
  /** How long an approval stays valid; tests set a negative value to prove expiry. */
  approvalTtlMs?: number;
  trace?: (event: string) => void;
};

/**
 * The governed door (DSoR). Every command runs one pipeline, in order:
 * identity (from the tenant module's caller), authority re-checked in the database,
 * rules, approval when a rule demands one, idempotency, the decision recorded before
 * any answer (refusals included), the intent recorded before any side effect, the
 * port call, and the evidence. An unknown outcome is reported as OUTCOME_UNKNOWN,
 * never as success or failure.
 */
export class Door {
  // Ids are random, not a per-instance counter: two Worker isolates must never
  // produce the same id for two different decisions, intents or evidence rows.
  constructor(private readonly deps: DoorDeps) {}

  /** Reads go through the same door and the same port, with the caller's company. */
  async listAccounts(caller: Caller): Promise<AccountRow[]> {
    await this.requireRole(caller, "read_books");
    return this.deps.adapterFor(caller.companyId).listAccounts(caller);
  }

  async readTransactions(caller: Caller, period: string): Promise<TransactionRow[]> {
    await this.requireRole(caller, "read_books");
    return this.deps.adapterFor(caller.companyId).listTransactions(caller, period);
  }

  private async requireRole(caller: Caller, action: Action): Promise<Role> {
    const role = await this.deps.memberships.roleOf(caller.userId, caller.companyId);
    if (!role || !can(role, action)) throw new Refused("forbidden", `The ${role ?? "unknown"} role may not ${action}.`);
    return role;
  }

  async execute(caller: Caller, rawCommand: unknown, idempotencyKey: string): Promise<DoorOutcome> {
    const command = commandSchema.safeParse(rawCommand);
    if (!command.success) {
      const decisionId = await this.recordDecision(caller, "unknown", "refused", "invalid-command");
      return {
        status: "refused",
        code: "invalid-command",
        reason: "The command is not valid. A company id is never part of a command: the company comes from the caller.",
        decisionId,
      };
    }

    const parsed = command.data;
    const action: Action = parsed.kind === "approve" ? "approve_close" : "post_entries";

    // Authority re-checked in the database, not taken from the caller's word.
    const role = await this.deps.memberships.roleOf(caller.userId, caller.companyId);
    if (!role || !can(role, action)) {
      const decisionId = await this.recordDecision(caller, action, "refused", "forbidden");
      return { status: "refused", code: "forbidden", reason: `The ${role ?? "unknown"} role may not ${action}.`, decisionId };
    }

    if (parsed.kind === "approve") {
      // Exactly once: the first click claims the intent; a repeat is a replay,
      // never a second approval, decision or evidence record.
      const claimed = await this.deps.approvals.claim(caller.companyId, parsed.intentId);
      if (!claimed) {
        if (await this.deps.approvals.has(caller.companyId, parsed.intentId)) {
          return { status: "committed", evidenceId: "replayed", result: { approved: parsed.intentId, replayed: true } };
        }
        // Claimed but not recorded (a crash in between): fail closed, never a second write.
        const decisionId = await this.recordDecision(caller, action, "refused", "approval-incomplete");
        return {
          status: "refused",
          code: "approval-incomplete",
          reason: "The approval was already claimed but is not recorded; ask for a new approval link.",
          decisionId,
        };
      }
      // The intent is saved before the approval write.
      const intent = await this.deps.intents.append({
        id: `intent-${randomUUID()}`,
        companyId: caller.companyId,
        action,
        key: idempotencyKey,
        at: this.deps.now().toISOString(),
      });
      await this.deps.approvals.add(caller.companyId, parsed.intentId, caller.userId);
      await this.recordDecision(caller, action, "allowed");
      const evidence = await this.deps.evidence.append(this.evidenceRow(caller, intent.id, "approval recorded"));
      return { status: "committed", evidenceId: evidence.id, result: { approved: parsed.intentId } };
    }

    if (parsed.kind === "post_entries") {
      // The controls come first: a refused command must not reserve its key.
      // One command is one currency: minor units of PKR and USD are not a number.
      const currencies = new Set(parsed.entries.map((entry) => entry.currency));
      if (currencies.size > 1) {
        const decisionId = await this.recordDecision(caller, action, "refused", "mixed-currencies");
        return {
          status: "refused",
          code: "mixed-currencies",
          reason: "One command must be in one currency. Split it by currency.",
          decisionId,
        };
      }
      // The threshold measures the exposure, not the net: a credit never hides a debit.
      const exposure = parsed.entries.reduce((sum, entry) => sum + (entry.amountMinor < 0n ? -entry.amountMinor : entry.amountMinor), 0n);
      if (exposure >= this.deps.rules.approvalThresholdMinor) {
        const hash = commandHash(parsed.entries);
        if (!(await this.deps.approvals.has(caller.companyId, idempotencyKey))) {
          // Record what an approval would authorise BEFORE anyone approves it.
          const expiresAt = new Date(this.deps.now().getTime() + (this.deps.approvalTtlMs ?? APPROVAL_TTL_MS)).toISOString();
          await this.deps.approvals.request(caller.companyId, idempotencyKey, hash, expiresAt);
          const decisionId = await this.recordDecision(caller, action, "refused", "approval-required");
          return {
            status: "refused",
            code: "approval-required",
            reason: "The amount is over the approval threshold and no reviewer has approved it.",
            decisionId,
          };
        }
        // The approval must be for THIS command, unexpired, and used once.
        const consumed = await this.deps.approvals.consume(caller.companyId, idempotencyKey, hash, this.deps.now());
        if (consumed !== "ok") {
          const code = `approval-${consumed}`;
          const decisionId = await this.recordDecision(caller, action, "refused", code);
          return {
            status: "refused",
            code,
            reason: `The approval cannot be used (${consumed}). Ask the reviewer for a new approval link.`,
            decisionId,
          };
        }
      }

      // Then the idempotency claim, atomically reserved before any side effect.
      const claimed = await this.deps.idempotency.claim(caller.companyId, idempotencyKey);
      if (claimed === "done") {
        const saved = await this.deps.idempotency.result(caller.companyId, idempotencyKey);
        if (saved) return { status: "committed", evidenceId: saved.evidenceId, result: saved.result };
        // Claimed but not finished: a crash (or a concurrent copy) may have run the side
        // effect. Never report success or failure: record the intent and settle by reconciliation.
        const intent = await this.deps.intents.append({
          id: `intent-${randomUUID()}`,
          companyId: caller.companyId,
          action,
          key: idempotencyKey,
          at: this.deps.now().toISOString(),
        });
        return { status: "outcome_unknown", intentId: intent.id };
      }
    }

    await this.recordDecision(caller, action, "allowed");
    const intent = await this.deps.intents.append({
      id: `intent-${randomUUID()}`,
      companyId: caller.companyId,
      action,
      key: idempotencyKey,
      at: this.deps.now().toISOString(),
    });

    try {
      const adapter = this.deps.adapterFor(caller.companyId);
      let result: unknown;
      if (parsed.kind === "post_entries") {
        this.deps.trace?.("port.postEntries");
        result = await adapter.postEntries(caller, parsed.entries, idempotencyKey);
      } else {
        this.deps.trace?.("port.closePeriod");
        await adapter.closePeriod(caller, parsed.period);
        result = { closed: parsed.period };
      }

      const evidence = await this.deps.evidence.append(this.evidenceRow(caller, intent.id, "port call succeeded"));
      if (parsed.kind === "post_entries") {
        await this.deps.idempotency.complete(caller.companyId, idempotencyKey, { result, evidenceId: evidence.id });
      }
      return { status: "committed", evidenceId: evidence.id, result };
    } catch {
      // The call may or may not have happened. Never say success or failure.
      return { status: "outcome_unknown", intentId: intent.id };
    }
  }

  private async recordDecision(caller: Caller, action: string, outcome: "allowed" | "refused", code?: string): Promise<string> {
    const id = `decision-${randomUUID()}`;
    await this.deps.decisions.append({
      id,
      companyId: caller.companyId,
      userId: caller.userId,
      action,
      outcome,
      code,
      ksorVersions: this.deps.ksor?.versionsFor(action) ?? [], // only admitted rules, with their versions
      at: this.deps.now().toISOString(),
    });
    return id;
  }

  private evidenceRow(caller: Caller, intentId: string | null, summary: string): EvidenceRow {
    return {
      id: `evidence-${randomUUID()}`,
      companyId: caller.companyId,
      intentId,
      summary,
      at: this.deps.now().toISOString(),
    };
  }
}

/** In-memory stores with the same interfaces as their Neon tables; `events` records the order. */
export function memoryDoorStores(events: string[]) {
  const decisions: DecisionRow[] = [];
  const intents: IntentRow[] = [];
  const evidence: EvidenceRow[] = [];
  const approvals = new Map<string, { commandHash?: string; expiresAt?: string; approvedBy?: string; consumedAt?: string }>();
  const claimed = new Set<string>();
  // A key is reserved the moment it is claimed ("pending"), so two concurrent copies
  // can never both see "new" and both run the side effect.
  const idempotency = new Map<string, { result: unknown; evidenceId: string } | "pending">();

  return {
    memberships: (rows: Membership[]) => memoryMemberships(rows),
    rules: (rules: { approvalThresholdMinor: bigint }) => rules,
    approvals: () => ({
      async add(companyId: string, intentId: string, by: string) {
        const key = `${companyId}:${intentId}`;
        approvals.set(key, { ...approvals.get(key), approvedBy: by });
      },
      async has(companyId: string, intentId: string) {
        return Boolean(approvals.get(`${companyId}:${intentId}`)?.approvedBy);
      },
      async claim(companyId: string, intentId: string) {
        const key = `${companyId}:${intentId}`;
        if (claimed.has(key)) return false;
        claimed.add(key);
        return true;
      },
      async request(companyId: string, intentId: string, commandHash: string, expiresAt: string) {
        const key = `${companyId}:${intentId}`;
        const row = approvals.get(key);
        // The first binding wins: a later request can't move the approval to other entries.
        if (!row?.commandHash) approvals.set(key, { ...row, commandHash, expiresAt });
      },
      async consume(companyId: string, intentId: string, commandHash: string, now: Date) {
        const row = approvals.get(`${companyId}:${intentId}`);
        if (!row?.approvedBy) return "not-approved" as const;
        if (!row.commandHash) return "not-bound" as const;
        if (row.consumedAt) return "already-used" as const;
        if (row.commandHash !== commandHash) return "changed-command" as const;
        if (row.expiresAt && now.getTime() > new Date(row.expiresAt).getTime()) return "expired" as const;
        row.consumedAt = now.toISOString();
        return "ok" as const;
      },
    }),
    idempotency: () => ({
      async claim(companyId: string, key: string): Promise<"new" | "done"> {
        const full = `${companyId}:${key}`;
        if (idempotency.has(full)) return "done";
        idempotency.set(full, "pending");
        return "new";
      },
      async complete(companyId: string, key: string, result: { result: unknown; evidenceId: string }) {
        idempotency.set(`${companyId}:${key}`, result);
      },
      async result(companyId: string, key: string) {
        const row = idempotency.get(`${companyId}:${key}`);
        return row === "pending" ? undefined : row;
      },
    }),
    decisions: () => ({
      rows: decisions,
      async append(row: DecisionRow) {
        decisions.push(row);
        events.push("decision");
      },
    }),
    intents: () => ({
      rows: intents,
      async append(row: IntentRow) {
        intents.push(row);
        events.push("intent");
        return row;
      },
    }),
    evidence: () => ({
      rows: evidence,
      async append(row: EvidenceRow) {
        evidence.push(row);
        events.push("evidence");
        return row;
      },
    }),
  };
}
