// One conversation, one Durable Object's worth of state. Every turn is saved as it
// goes, so a crash resumes; side effects go through the shared tool layer and the door.

import type { Caller } from "../core/context.js";
import type { EntryInput } from "../dsor/port.js";
import { callTool, type ToolDeps } from "../tools/registry.js";
import { newCorrelationId } from "../usage/usage.js";

export type ReceiptFile = { name: string; content: string };
export type Expense = { supplier: string; date: string; amountMinor: bigint; currency: "PKR" | "USD"; sha256: string };
export type ExpenseReader = (receipt: ReceiptFile, text: string) => Promise<Expense | { unreadable: string }>;

export type ConversationState = {
  companyId: string;
  conversationId: string;
  status: "open" | "waiting-approval";
  /** Every line carries the correlation id of the job it belongs to (step 25). */
  history: Array<{ at: string; event: string; correlationId: string }>;
  /** The job waiting on the reviewer keeps its id so the decision lands on the same job. */
  pendingApproval?: { intentId: string; entries: EntryInput[]; correlationId: string };
  seenReceipts: string[];
};

export interface ConversationStore {
  load(key: string): Promise<ConversationState | null>;
  save(key: string, state: ConversationState): Promise<void>;
}

/** The in-memory stand-in for Durable Object storage; `hooks` lets a test simulate a crash. */
export function memoryConversationStore(hooks?: { beforeSave?: (n: number) => void }): ConversationStore {
  const rows = new Map<string, ConversationState>();
  let saves = 0;
  return {
    async load(key) {
      const state = rows.get(key);
      return state ? structuredClone(state) : null;
    },
    async save(key, state) {
      saves += 1;
      hooks?.beforeSave?.(saves);
      rows.set(key, structuredClone(state));
    },
  };
}

function toDecimal(amountMinor: bigint): string {
  const negative = amountMinor < 0n;
  const abs = negative ? -amountMinor : amountMinor;
  return `${negative ? "-" : ""}${abs / 100n}.${(abs % 100n).toString().padStart(2, "0")}`;
}

export class Conversation {
  // Inside one Durable Object requests are handled one at a time; this queue is that promise.
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly deps: {
      store: ConversationStore;
      key: string;
      caller: Caller;
      tools: ToolDeps;
      reader: ExpenseReader;
      now: () => Date;
    },
  ) {}

  send(message: { text: string; receipt?: ReceiptFile }): Promise<string> {
    return this.enqueue(() => this.handle(message));
  }

  /** Called when the reviewer's signed link decides. The approval itself lives in the door. */
  approvalDecided(decision: "approved" | "rejected"): Promise<string> {
    // The same queue as send: two concurrent decisions cannot both see waiting-approval.
    return this.enqueue(() => this.decideApproval(decision));
  }

  // One turn at a time, in arrival order, whichever entry point it came through.
  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async load(): Promise<ConversationState> {
    return (
      (await this.deps.store.load(this.deps.key)) ?? {
        companyId: this.deps.caller.companyId,
        conversationId: this.deps.key,
        status: "open",
        history: [],
        seenReceipts: [],
      }
    );
  }

  private async save(state: ConversationState, event: string, correlationId: string): Promise<void> {
    state.history.push({ at: this.deps.now().toISOString(), event, correlationId });
    await this.deps.store.save(this.deps.key, state);
  }

  private async handle(message: { text: string; receipt?: ReceiptFile }): Promise<string> {
    const state = await this.load();
    // One correlation id for this job (a message and the work it causes), reused by its approval.
    const correlationId = newCorrelationId();

    if (!message.receipt) {
      await this.save(state, `message received: ${message.text.slice(0, 80)}`, correlationId);
      return "I can record an expense from a receipt photo, and I answer questions from the books.";
    }

    const read = await this.deps.reader(message.receipt, message.text);
    if ("unreadable" in read) {
      await this.save(state, "receipt unreadable: asked for a clearer photo", correlationId);
      return `I couldn't read that receipt (${read.unreadable}). Could you send a clearer photo, or type the amount and the supplier?`;
    }

    if (state.seenReceipts.includes(read.sha256)) {
      await this.save(state, `duplicate receipt flagged: ${read.sha256.slice(0, 8)}`, correlationId);
      return "This looks like a receipt I have seen before (the same file). I have not recorded it twice; please check it.";
    }

    const intentId = `expense:${read.sha256}`;
    const entries: EntryInput[] = [
      { date: read.date, description: read.supplier, amountMinor: read.amountMinor, currency: read.currency, category: "ASK" },
    ];

    // Saved BEFORE the side effect: a crash now resumes with the receipt known.
    state.seenReceipts.push(read.sha256);
    await this.save(state, `receipt read: ${read.supplier} ${read.amountMinor} ${read.currency}`, correlationId);

    const result = await callTool(
      "record_expense",
      this.deps.caller,
      {
        supplier: read.supplier,
        date: read.date,
        amount: toDecimal(read.amountMinor),
        currency: read.currency,
        category: "ASK",
        receiptSha256: read.sha256,
      },
      this.deps.tools,
    );

    if (!result.ok) {
      await this.save(state, `tool refused: ${result.error.code}`, correlationId);
      return `I couldn't record it: ${result.error.message}`;
    }

    const data = result.data as { status: "committed" | "refused" | "outcome_unknown"; code?: string; message: string };
    if (data.status === "committed") {
      await this.save(state, `posted expense ${intentId}`, correlationId);
      return `Recorded ${read.supplier}. The reviewer sees the entry and its evidence.`;
    }
    if (data.status === "refused" && data.code === "approval-required") {
      state.status = "waiting-approval";
      state.pendingApproval = { intentId, entries, correlationId };
      await this.save(state, "waiting for the reviewer's approval", correlationId);
      return "This one is over the approval limit, so I sent it to the reviewer's signed link. Nothing is posted until they approve.";
    }
    if (data.status === "outcome_unknown") {
      await this.save(state, "outcome unknown after the post", correlationId);
      return "The post's outcome is unknown. I won't retry blindly: the reviewer must reconcile it first.";
    }
    await this.save(state, `refused: ${data.code ?? "unknown"}`, correlationId);
    return `I couldn't record it: ${data.message}`;
  }

  // The body of an approval decision; only reached through the queue above.
  private async decideApproval(decision: "approved" | "rejected"): Promise<string> {
    const state = await this.load();
    if (state.status !== "waiting-approval" || !state.pendingApproval) return "There is no approval waiting.";
    const pending = state.pendingApproval;
    // The reviewer's decision belongs to the job that asked for it.
    const correlationId = pending.correlationId;

    if (decision === "rejected") {
      state.status = "open";
      delete state.pendingApproval;
      await this.save(state, "approval rejected: nothing posted", correlationId);
      return "Rejected: nothing was posted.";
    }

    state.status = "open";
    delete state.pendingApproval;
    await this.save(state, "approval given: posting with the same key", correlationId);
    const result = await this.deps.tools.door.execute(this.deps.caller, { kind: "post_entries", entries: pending.entries }, pending.intentId);
    await this.save(state, `after approval: ${result.status}`, correlationId);
    return result.status === "committed" ? "Approved and recorded." : `After approval: ${result.status}.`;
  }
}
