// Step 37: disputes and credits, append-only. A credit is a NEW row that points at
// the disputed usage; the usage row is never edited or deleted. A dispute's state
// is folded from its events, so resolving one twice is refused by the fold itself.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Refused } from "../core/errors.js";
import type { Currency } from "../core/money.js";

export type DisputeEvent =
  | { kind: "opened"; disputeId: string; companyId: string; usageId: string; reason: string; openedBy: string; at: string }
  | {
      kind: "decided";
      disputeId: string;
      companyId: string;
      outcome: "upheld" | "rejected" | "withdrawn";
      reason: string;
      decidedBy: string;
      /** The credit this decision intended, written before the credit row (reconciled if it is missing). */
      creditId?: string;
      at: string;
    };

export type DisputeState = "open" | "upheld" | "rejected" | "withdrawn";

export interface DisputeStore {
  append(event: DisputeEvent): Promise<void>;
  forCompany(companyId: string): Promise<DisputeEvent[]>;
}

export function memoryDisputeStore(): DisputeStore {
  const rows: DisputeEvent[] = [];
  return {
    async append(event) {
      rows.push(structuredClone(event));
    },
    async forCompany(companyId) {
      return rows.filter((event) => event.companyId === companyId).map((event) => structuredClone(event));
    },
  };
}

export type CreditRecord = {
  id: string;
  companyId: string;
  disputeId: string;
  usageId: string;
  amountMinor: bigint;
  currency: Currency;
  reason: string;
  issuedBy: string;
  issuedAt: string;
};

export interface CreditStore {
  append(record: CreditRecord): Promise<void>;
  forCompany(companyId: string): Promise<CreditRecord[]>;
}

export function memoryCreditStore(): CreditStore {
  const rows: CreditRecord[] = [];
  return {
    async append(record) {
      rows.push(structuredClone(record));
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => structuredClone(row));
    },
  };
}

/** The state of one dispute, folded from its events: a decision is final. */
export function disputeState(events: readonly DisputeEvent[]): DisputeState {
  const decided = events.find((event) => event.kind === "decided");
  if (decided && decided.kind === "decided") return decided.outcome;
  return "open";
}

const openInput = z
  .object({
    companyId: z.string().min(1),
    usageId: z.string().min(1),
    reason: z.string().min(1).max(2000),
    openedBy: z.string().min(1),
  })
  .strict();

export async function openDispute(
  store: DisputeStore,
  input: z.infer<typeof openInput> & { now: () => Date },
): Promise<{ id: string }> {
  const { now: clock, ...rest } = input;
  const parsed = openInput.parse(rest);
  const disputeId = `dispute-${randomUUID()}`;
  await store.append({ kind: "opened", disputeId, ...parsed, at: clock().toISOString() });
  return { id: disputeId };
}

const resolveInput = z
  .object({
    companyId: z.string().min(1),
    disputeId: z.string().min(1),
    outcome: z.enum(["upheld", "rejected", "withdrawn"]),
    reason: z.string().min(1).max(2000),
    decidedBy: z.string().min(1),
    amountMinor: z.bigint().optional(),
    currency: z.enum(["PKR", "USD"]).optional(),
  })
  .strict();

/**
 * Decides one open dispute. Upheld writes a credit row (never an edit of the usage
 * row); the decision event is written first with the credit's id, so a retry after
 * a crash is refused as already-decided instead of crediting twice.
 */
export async function resolveDispute(
  deps: { disputes: DisputeStore; credits: CreditStore; now: () => Date },
  rawInput: z.infer<typeof resolveInput>,
): Promise<{ state: Exclude<DisputeState, "open">; credit?: CreditRecord }> {
  const input = resolveInput.parse(rawInput);
  const events = (await deps.disputes.forCompany(input.companyId)).filter((event) => event.disputeId === input.disputeId);
  if (events.length === 0) throw new Refused("not-found", "No such dispute for this company.");
  if (disputeState(events) !== "open") throw new Refused("already-decided", "This dispute was already decided.");

  const opened = events.find((event) => event.kind === "opened");
  if (!opened || opened.kind !== "opened") throw new Refused("not-found", "The dispute has no opening record.");

  let credit: CreditRecord | undefined;
  if (input.outcome === "upheld") {
    if (input.amountMinor === undefined || input.amountMinor <= 0n || !input.currency) {
      throw new Refused("bad-credit", "An upheld dispute needs a positive credit amount and its currency.");
    }
    credit = {
      id: `credit-${randomUUID()}`,
      companyId: input.companyId,
      disputeId: input.disputeId,
      usageId: opened.usageId,
      amountMinor: input.amountMinor,
      currency: input.currency,
      reason: input.reason,
      issuedBy: input.decidedBy,
      issuedAt: deps.now().toISOString(),
    };
  }

  await deps.disputes.append({
    kind: "decided",
    disputeId: input.disputeId,
    companyId: input.companyId,
    outcome: input.outcome,
    reason: input.reason,
    decidedBy: input.decidedBy,
    ...(credit ? { creditId: credit.id } : {}),
    at: deps.now().toISOString(),
  });
  if (credit) await deps.credits.append(credit);
  return { state: input.outcome, ...(credit ? { credit } : {}) };
}
