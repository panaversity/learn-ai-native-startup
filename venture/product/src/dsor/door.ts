// Why: the only way to change a shop's books. Every command passes the same checks in the same
// order (section 21 of the DSoR specification), and each stage is written down before the next.
import { type Db, type Query, StoreUnavailable } from "../db.ts";
import type { Applied, Rule } from "../rules/rules.ts";
import { may, type Role } from "../roles.ts";
import { Denied, type Operation, type Posting, prepare, type Prepared } from "./operations.ts";
import { logJob } from "../log.ts";
import { insertUsage } from "../usage.ts";
import { type BankLine, type Caller, type LedgerPort, Refused } from "./port.ts";

export type ProposalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "EXECUTING" | "COMMITTED" | "FAILED" | "INVALIDATED" | "OUTCOME_UNKNOWN";
export type Outcome =
  | { status: ProposalStatus; proposalId: string; reviewerId: string; expiresAt: number; reason: string; note?: string; correlationId: string }
  | { status: "DENIED"; code: string; reason: string };

export type Proposal = {
  proposalId: string; key: string; operation: Operation; period: string;
  payload: { input: unknown; posting: Posting; needs: string[] };
  payloadHash: string; requestedBy: string; reason: string; status: ProposalStatus;
  reviewerId: string; expiresAt: number; note: string | null; conversationId: string; taskId: string | null; correlationId: string;
};

type Options = {
  db: Db;
  ledgers: Record<string, LedgerPort>;
  rules: Rule[];
  hasReceipt(caller: Caller, sha256: string): Promise<boolean>;
  hasFile(caller: Caller, sha256: string): Promise<boolean>;
  now(): number;
  approvalMs: number;
};
type AuditRow = { kind: "decision" | "intent" | "outcome" | "transition"; operation: string; outcome: string; reason?: string; proposal?: Proposal | undefined; controls?: Applied[] };

const denied = (code: string, reason: string): Outcome => ({ status: "DENIED", code, reason });

/** Where the work is: the close it belongs to, or the conversation. */
const jobOf = (p: Proposal) => p.conversationId.replace(/^process:/, "");

/** The same value always gives the same text, whatever order its fields came in. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  const fields = Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${fields.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}
async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class Door {
  constructor(private readonly o: Options) {}

  /** A read passes the same identity and permission checks. A refusal is recorded. */
  async read<T>(caller: Caller, operation: string, work: (ledger: LedgerPort) => Promise<T>): Promise<{ status: "OK"; value: T } | Extract<Outcome, { status: "DENIED" }>> {
    // Who they are and which books it is come in one question: a read is by far the most frequent thing we do.
    const known = await this.guard(async () => {
      const [c] = await this.o.db.tx(caller.companyId, (q) => q<{ adapter: string; role: Role | null }>("SELECT adapter, (SELECT role FROM members WHERE member_id = $1 AND active) AS role FROM companies", [caller.memberId]));
      return (await this.unauthorized(caller, operation, c?.role ?? null)) ?? { status: "KNOWN" as const, adapter: c!.adapter };
    });
    if (known.status !== "KNOWN") return known as Extract<Outcome, { status: "DENIED" }>;
    const ledger = this.o.ledgers[known.adapter];
    if (!ledger) throw new Error("This company has no books connected");
    return { status: "OK", value: await work(ledger) };
  }

  /** Writes down a refusal that happened outside the door, such as a tool input we don't accept. */
  refuse(caller: Caller, operation: string, code: string, reason: string, proposal?: Proposal): Promise<Outcome> {
    return this.guard(async () => {
      await this.o.db.tx(caller.companyId, async (q) => {
        const known = await q("SELECT 1 FROM companies"); // a company that doesn't exist has no record to write in
        if (known.length) await this.audit(q, caller, { kind: "decision", operation, outcome: "DENY", reason: `${code}: ${reason}`, proposal });
      });
      return denied(code, reason);
    });
  }

  /** Decides on a command and records the decision. It never touches the books. */
  propose(caller: Caller, operation: Operation, input: unknown, key: string, origin: { conversationId: string; taskId?: string; correlationId?: string }): Promise<Outcome> {
    return this.guard(async () => {
      const refusal = await this.unauthorized(caller, operation);
      if (refusal) return refusal;

      const earlier = await this.find(caller, "idempotency_key", key);
      if (earlier) return this.replay(caller, operation, input, earlier);

      let prepared: Prepared;
      try {
        prepared = await this.prepare(caller, operation, input);
      } catch (error) {
        if (error instanceof Denied) return this.refuse(caller, operation, error.code, error.message);
        throw error;
      }
      const payload = { input, posting: prepared.posting, needs: prepared.needs };
      const waits = prepared.needs.length > 0;
      const proposal: Proposal = {
        proposalId: `prop-${crypto.randomUUID()}`, key, operation, period: prepared.posting.period, payload,
        payloadHash: await sha256(canonical(payload)), requestedBy: caller.memberId,
        reason: prepared.needs.join("; "), status: waits ? "PENDING" : "APPROVED", reviewerId: "",
        expiresAt: this.o.now() + this.o.approvalMs, note: null, conversationId: origin.conversationId, taskId: origin.taskId ?? null, correlationId: origin.correlationId ?? crypto.randomUUID(),
      };

      const stored = await this.o.db.tx(caller.companyId, async (q) => {
        const [reviewer] = await q<{ member_id: string }>("SELECT member_id FROM members WHERE role = 'reviewer' AND active AND member_id <> $1 ORDER BY member_id LIMIT 1", [caller.memberId]);
        if (waits && !reviewer) return "NO_REVIEWER" as const;
        proposal.reviewerId = reviewer?.member_id ?? caller.memberId;
        const p = proposal;
        // The insert is the claim: of two calls with one key, or two closes of one month, one gets in.
        const claimed = await q(
          `INSERT INTO proposals (company_id, proposal_id, idempotency_key, operation, period, payload, payload_hash, requested_by, reason, status, reviewer_id, expires_at, conversation_id, task_id, correlation_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, to_timestamp($12 / 1000.0), $13, $14, $15) ON CONFLICT DO NOTHING RETURNING 1`,
          [caller.companyId, p.proposalId, key, operation, p.period, JSON.stringify(payload), p.payloadHash, p.requestedBy, p.reason, p.status, p.reviewerId, p.expiresAt, p.conversationId, p.taskId, p.correlationId]);
        if (claimed.length === 0) return "TAKEN" as const;
        await this.audit(q, caller, { kind: "decision", operation, outcome: waits ? "REQUIRE_APPROVAL" : "ALLOW", reason: p.reason, proposal, controls: prepared.controls });
        return "STORED" as const;
      });
      if (stored === "NO_REVIEWER") return this.refuse(caller, operation, "NO_REVIEWER", "This shop has nobody else who can approve");
      if (stored === "TAKEN") {
        const other = await this.find(caller, "idempotency_key", key);
        return other ? this.replay(caller, operation, input, other) : this.refuse(caller, operation, "CONFLICT", `A close of ${proposal.period} is already waiting`);
      }
      return this.view(proposal);
    });
  }

  /** The reviewer's yes or no. Only the named person, acting directly, on exactly what they were shown. */
  decide(caller: Caller, proposalId: string, decision: "approve" | "reject", payloadHash: string, note = "", minutes: number | null = null): Promise<Outcome> {
    return this.guard(async () => {
      if (caller.via === "agent") return this.refuse(caller, "decide", "AGENT_CANNOT_APPROVE", "A person approves, never the worker");
      const refusal = await this.unauthorized(caller, "decide");
      if (refusal) return refusal;
      const p = await this.find(caller, "proposal_id", proposalId);
      const refuse = (code: string, reason: string) => this.refuse(caller, "decide", code, reason, p ?? undefined);
      if (!p) return refuse("NOT_FOUND", "There is no such proposal");
      if (p.reviewerId !== caller.memberId || p.requestedBy === caller.memberId) return refuse("NOT_PERMITTED", "Another person was asked to approve this");
      if (p.status === "EXPIRED" || (p.status === "PENDING" && this.late(p))) {
        await this.expire(caller, proposalId);
        return refuse("EXPIRED", "The time to answer has passed");
      }
      if (payloadHash !== p.payloadHash) return refuse("APPROVAL_MISMATCH", "This isn't what was shown");
      const to = decision === "approve" ? "APPROVED" : "REJECTED";
      // Agreeing to take an expense back says that the job which recorded it was wrong.
      const moved = await this.move(caller, p, ["PENDING"], to, { kind: "transition", reason: note.slice(0, 500) }, note.slice(0, 500),
        (q) => insertUsage(q, caller.companyId, { key: `review:${proposalId}`, correlationId: p.correlationId, job: jobOf(p), part: "review", work: p.operation, review: { outcome: (to === "APPROVED") === (p.operation !== "undo_expense") ? "accepted" : "corrected", minutes } }));
      if (!moved) return refuse("ALREADY_DECIDED", "This was already decided");
      return this.view({ ...p, status: to, note });
    });
  }

  /** Marks a proposal nobody answered. */
  async expire(caller: Caller, proposalId: string): Promise<void> {
    const p = await this.find(caller, "proposal_id", proposalId);
    if (p && this.late(p)) await this.move(caller, p, ["PENDING", "APPROVED"], "EXPIRED", { kind: "transition", reason: "Nobody acted in time" });
  }

  /** Takes back a proposal that hasn't been posted. */
  async withdraw(caller: Caller, proposalId: string, why: string): Promise<void> {
    const p = await this.find(caller, "proposal_id", proposalId);
    if (p) await this.move(caller, p, ["PENDING", "APPROVED"], "INVALIDATED", { kind: "transition", reason: why }, why);
  }

  /** Bank lines from a feed whose signature was checked. The bank is the authority on them, so nobody approves them. */
  receiveLines(companyId: string, period: string, lines: BankLine[], eventId: string): Promise<{ status: "OK"; value: number } | Extract<Outcome, { status: "DENIED" }>> {
    const caller: Caller = { companyId, memberId: "bank-feed", via: "agent" };
    return this.guard(async () => {
      const { ledger } = await this.company(caller);
      if ((await ledger.statement(caller, period))?.closed) return (await this.refuse(caller, "receive_lines", "PERIOD_CLOSED", `${period} is closed. Event ${eventId}`)) as Extract<Outcome, { status: "DENIED" }>;
      await this.o.db.tx(companyId, (q) => this.audit(q, caller, { kind: "decision", operation: "receive_lines", outcome: "ALLOW", reason: `event ${eventId}, ${lines.length} lines` }));
      return { status: "OK" as const, value: await ledger.addBankLines(caller, period, lines) };
    });
  }

  /** Posts an approved proposal, exactly as stored. Safe to call again: it posts once. */
  execute(caller: Caller, proposalId: string): Promise<Outcome> {
    return this.guard(async () => {
      const refusal = await this.unauthorized(caller, "execute");
      if (refusal) return refusal;
      const p = await this.find(caller, "proposal_id", proposalId);
      if (!p) return this.refuse(caller, "execute", "NOT_FOUND", "There is no such proposal");
      if (p.status === "EXECUTING" || p.status === "OUTCOME_UNKNOWN") return this.reconcile(caller, p);
      if (p.status === "COMMITTED" || p.status === "FAILED" || p.status === "INVALIDATED") return this.view(p);
      if (p.status === "EXPIRED" || this.late(p)) {
        await this.expire(caller, proposalId);
        return this.refuse(caller, "execute", "EXPIRED", "The approval has expired", p);
      }
      if (p.status !== "APPROVED") return this.refuse(caller, "execute", "NOT_APPROVED", `It is ${p.status}`, p);

      // Check everything again: the books, the rules or the reviewer may have changed since.
      const problem = await this.recheck(caller, p);
      if (typeof problem === "string") {
        await this.move(caller, p, ["APPROVED"], "INVALIDATED", { kind: "decision", reason: problem }, problem);
        return this.view({ ...p, status: "INVALIDATED", reason: problem });
      }

      const mayStart = await this.o.db.tx(caller.companyId, async (q) => {
        const claimed = await q("UPDATE proposals SET status = 'EXECUTING' WHERE proposal_id = $1 AND status = 'APPROVED' RETURNING 1", [proposalId]);
        if (claimed.length === 0) return false;
        await this.audit(q, caller, { kind: "decision", operation: p.operation, outcome: "ALLOW", proposal: p, controls: problem.controls });
        await this.audit(q, caller, { kind: "intent", operation: p.operation, outcome: "EXECUTING", proposal: p });
        return true;
      });
      if (!mayStart) return this.view((await this.find(caller, "proposal_id", proposalId))!);

      const { ledger } = await this.company(caller);
      const { posting } = p.payload;
      try {
        if (posting.records) await ledger.importRecords(caller, posting.period, posting.records, p.key);
        else await ledger.postEntries(caller, posting.period, posting.entries, p.key, posting.receipt);
        if (posting.closes) await ledger.closePeriod(caller, posting.period);
      } catch (error) {
        if (error instanceof Refused) return this.finish(caller, p, "FAILED", `${error.code}: ${error.message}`);
        return this.finish(caller, p, "OUTCOME_UNKNOWN", "The books didn't answer. It may or may not have been posted.");
      }
      return this.finish(caller, p, "COMMITTED");
    });
  }

  /** A person settles a posting whose outcome isn't known, after looking at the books. */
  settle(caller: Caller, proposalId: string, found: "posted" | "not_posted"): Promise<Outcome> {
    return this.guard(async () => {
      if (caller.via !== "direct") return this.refuse(caller, "settle", "AGENT_CANNOT_SETTLE", "A person settles this, never the worker");
      const refusal = await this.unauthorized(caller, "settle");
      if (refusal) return refusal;
      const p = await this.find(caller, "proposal_id", proposalId);
      if (p?.status !== "OUTCOME_UNKNOWN") return this.refuse(caller, "settle", "NOTHING_TO_SETTLE", "Its outcome is already known", p ?? undefined);
      const now = await this.reconcile(caller, p);
      if (now.status === "COMMITTED") return now;
      return this.finish(caller, p, found === "posted" ? "COMMITTED" : "FAILED", "Settled by a person");
    });
  }

  /** For the reviewer's page, and for the worker to see where a proposal stands. */
  show(caller: Caller, proposalId: string): Promise<Proposal | null> {
    return this.find(caller, "proposal_id", proposalId);
  }

  // The steps of the pipeline -------------------------------------------------

  private late(p: Proposal): boolean {
    // An expense that needed nobody's approval doesn't expire while the worker restarts.
    return p.payload.needs.length > 0 && this.o.now() > p.expiresAt;
  }

  private async unauthorized(caller: Caller, operation: string, now?: Role | null): Promise<Outcome | null> {
    if (caller.within && !caller.within.may.includes(operation)) return this.refuse(caller, operation, "NOT_IN_CONTRACT", `${caller.within.name} doesn't do this`);
    const role = now === undefined ? await this.role(caller, caller.memberId) : now;
    if (role && may(role, operation)) return null;
    return this.refuse(caller, operation, "NOT_PERMITTED", "You aren't allowed to do this");
  }

  /** The member's role now, or null if they aren't one. */
  async role(caller: Caller, memberId: string): Promise<Role | null> {
    const [m] = await this.o.db.tx(caller.companyId, (q) => q<{ role: Role }>("SELECT role FROM members WHERE member_id = $1 AND active", [memberId]));
    return m?.role ?? null;
  }

  private async company(caller: Caller): Promise<{ ledger: LedgerPort; currency: string }> {
    const [c] = await this.o.db.tx(caller.companyId, (q) => q<{ adapter: string; currency: string }>("SELECT adapter, currency FROM companies"));
    const ledger = c && this.o.ledgers[c.adapter];
    if (!ledger) throw new Error("This company has no books connected");
    return { ledger, currency: c.currency };
  }

  private async prepare(caller: Caller, operation: Operation, input: unknown): Promise<Prepared> {
    const today = new Date(this.o.now()).toISOString().slice(0, 10);
    return prepare(operation, input, { caller, ...(await this.company(caller)), rules: this.o.rules, today, hasReceipt: this.o.hasReceipt, hasFile: this.o.hasFile });
  }

  private async recheck(caller: Caller, p: Proposal): Promise<Prepared | string> {
    if (p.payload.needs.length > 0 && (await this.role(caller, p.reviewerId)) !== "reviewer") return "The person who approved it is no longer a reviewer";
    let again: Prepared;
    try {
      again = await this.prepare(caller, p.operation, p.payload.input);
    } catch (error) {
      if (error instanceof Denied) return `${error.code}: ${error.message}`;
      throw error;
    }
    // A late receipt is entered on the day it was proposed. Any other difference voids the approval.
    const sameDay = (posting: Posting) => canonical({ ...posting, entries: posting.entries.map((e) => ({ ...e, date: posting.closes ? e.date : "" })) });
    if (sameDay(again.posting) !== sameDay(p.payload.posting) && again.posting.period === p.payload.posting.period) return "What would be posted has changed since it was shown";
    const fresh = again.needs.find((need) => !p.payload.needs.includes(need));
    return fresh ? `It now needs approval: ${fresh}` : again;
  }

  /** The intent was written, but not how it ended. Look the action up by its key, and never repeat it. */
  private async reconcile(caller: Caller, p: Proposal): Promise<Outcome> {
    const { ledger } = await this.company(caller);
    let posted: boolean;
    try {
      posted = await ledger.wasPosted(caller, p.key);
      if (posted && p.payload.posting.closes) await ledger.closePeriod(caller, p.period); // closing twice is one close
    } catch {
      posted = false;
    }
    if (posted) return this.finish(caller, p, "COMMITTED", "Found by its key");
    if (p.status === "OUTCOME_UNKNOWN") return this.view(p);
    return this.finish(caller, p, "OUTCOME_UNKNOWN", "It isn't in the books now. A person must check before anything is tried again.");
  }

  private async finish(caller: Caller, p: Proposal, status: ProposalStatus, reason = ""): Promise<Outcome> {
    const moved = await this.move(caller, p, ["EXECUTING", "OUTCOME_UNKNOWN"], status, { kind: "outcome", reason }, reason);
    return this.view(moved ? { ...p, status, reason } : (await this.find(caller, "proposal_id", p.proposalId))!);
  }

  private replay(caller: Caller, operation: Operation, input: unknown, p: Proposal): Promise<Outcome> | Outcome {
    if (p.operation === operation && canonical(p.payload.input) === canonical(input)) return this.view(p);
    return this.refuse(caller, operation, "IDEMPOTENCY_CONFLICT", "This key was used for something else", p);
  }

  private view(p: Proposal): Outcome {
    const { proposalId, status, reviewerId, expiresAt, reason, note, correlationId } = p;
    return { status, proposalId, reviewerId, expiresAt, reason, correlationId, ...(note && { note }) };
  }

  /** Changes the status only from one of the expected ones, and records it in the same transaction. */
  private move(caller: Caller, p: Proposal, from: ProposalStatus[], to: ProposalStatus, entry: Pick<AuditRow, "kind" | "reason">, note?: string, also?: (q: Query) => Promise<void>): Promise<boolean> {
    return this.o.db.tx(caller.companyId, async (q) => {
      const moved = await q("UPDATE proposals SET status = $1, note = COALESCE($2, note) WHERE proposal_id = $3 AND status = ANY($4) RETURNING 1", [to, note || null, p.proposalId, from]);
      if (moved.length) await this.audit(q, caller, { ...entry, operation: p.operation, outcome: to, proposal: p });
      if (moved.length) await also?.(q);
      return moved.length > 0;
    });
  }

  private async find(caller: Caller, by: "proposal_id" | "idempotency_key", value: string): Promise<Proposal | null> {
    const [p] = await this.o.db.tx(caller.companyId, (q) =>
      q<Record<string, never> & { expires_at: Date }>(`SELECT * FROM proposals WHERE ${by} = $1`, [value]),
    );
    if (!p) return null;
    return {
      proposalId: p.proposal_id!, key: p.idempotency_key!, operation: p.operation!, period: p.period!, payload: p.payload!, payloadHash: p.payload_hash!,
      requestedBy: p.requested_by!, reason: p.reason!, status: p.status!, reviewerId: p.reviewer_id!, expiresAt: p.expires_at.getTime(),
      note: p.note!, conversationId: p.conversation_id!, taskId: p.task_id!, correlationId: p.correlation_id!,
    };
  }

  private async audit(q: Query, caller: Caller, row: AuditRow): Promise<void> {
    await q(
      `INSERT INTO audit (company_id, kind, operation, outcome, member_id, via, proposal_id, idempotency_key, payload_hash, reason, controls, contract)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [caller.companyId, row.kind, row.operation, row.outcome, caller.memberId, caller.via, row.proposal?.proposalId ?? null, row.proposal?.key ?? null, row.proposal?.payloadHash ?? null, row.reason || null, JSON.stringify(row.controls ?? []), caller.within?.name ?? null]);
    if (row.proposal) logJob("door", { companyId: caller.companyId, correlationId: row.proposal.correlationId, name: `${row.kind} ${row.operation}`, outcome: row.outcome });
  }

  /** If our own records can't be written, nothing goes ahead. */
  private async guard<T>(work: () => Promise<T>): Promise<T | Extract<Outcome, { status: "DENIED" }>> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof StoreUnavailable) return denied("EVIDENCE_STORE_UNAVAILABLE", "Our records can't be reached, so nothing was done") as Extract<Outcome, { status: "DENIED" }>;
      throw error;
    }
  }
}
