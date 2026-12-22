// Why: the monthly close, as a durable process. Each step's result is saved, it can wait for days,
// and no model decides what happens next.
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { coordinator } from "../coordinator.ts";
import { database, type Db, type Query } from "../db.ts";
import { openDoor, WAITS } from "../doors.ts";
import type { Door, Outcome } from "../dsor/door.ts";
import type { Caller, LedgerPort } from "../dsor/port.ts";
import { recordEvent, relay } from "../events.ts";
import { admittedRules, type Rule } from "../rules/rules.ts";
import { type Answers, buildMonth, type Draft } from "./build.ts";
import { confirmed, observed, reported, setStatus, type Status } from "./case-file.ts";
import { wakeSender } from "../channels/send.ts";
import { type CloseParams, PROCESS } from "./start.ts";

const REMINDERS = 2;
const monthBefore = (period: string) => {
  const [y, m] = period.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};
type End = { status: Status; why: string; evidence?: string };

export class MonthlyClose extends WorkflowEntrypoint<Env, CloseParams> {
  // The places a test replaces
  protected rules(): Rule[] { return admittedRules(); }
  protected ledger: ((db: Db) => LedgerPort) | undefined;
  protected waits() { return WAITS; }
  protected post(door: Door, caller: Caller, proposalId: string): Promise<Outcome> { return door.execute(caller, proposalId); }

  override async run(event: Readonly<WorkflowEvent<CloseParams>>, step: WorkflowStep): Promise<{ status: Status }> {
    const { companyId, memberId, period } = event.payload;
    const id = event.instanceId;
    let end: End;
    try {
      end = await this.close(event.payload, id, step);
    } catch (error) {
      console.error(`close ${id} failed`, error);
      end = { status: "failed", why: "A step kept failing. Nothing more will happen until someone starts it again" };
    }
    // The status, the case file and the event are one transaction: all of them happen, or none.
    await step.do("write down how it ended", async () => {
      await this.tx(companyId, async (q) => {
        await setStatus(q, companyId, period, end.status, { key: `${id}:end`, why: end.why, evidence: end.evidence });
        if (end.status === "closed") await recordEvent(q, companyId, { id: `closed:${id}`, type: "month.closed", payload: { period } });
        else if (end.status !== "stopped") await message(q, companyId, { id: `${id}:end`, to: memberId, kind: `close.${end.status}`, ref: period, body: end.why });
      });
    });
    await step.do("let go of the month", () => coordinator(this.env).release(companyId, period, id));
    await step.do("send the event and the messages", () => relay(this.env, companyId).then(() => wakeSender(this.env, companyId)));
    return { status: end.status };
  }

  private tx<T>(companyId: string, work: (q: Query) => Promise<T>): Promise<T> {
    return database(this.env.DATABASE_URL).tx(companyId, work);
  }

  private async close({ companyId, memberId, period, run }: CloseParams, id: string, step: WorkflowStep): Promise<End> {
    const caller: Caller = { companyId, memberId, via: "agent" };
    const { approvalMs, reminderMs, retryMs } = this.waits();
    const retry = { retries: { limit: 5, delay: retryMs, backoff: "exponential" as const } };
    const door = openDoor(this.env, { rules: this.rules(), ...(this.ledger && { ledger: this.ledger }), approvalMs });
    const say = (status: Status, why: string, evidence?: string) =>
      step.do(`status: ${status}`, retry, () => this.tx(companyId, (q) => setStatus(q, companyId, period, status, { key: `${id}:${status}`, why, evidence })));

    const may = await step.do("take the month", retry, () => coordinator(this.env).begin(companyId, period, id));
    if (may !== "ok") return { status: "stopped", why: may === "locked" ? "Another process holds this month" : "New work is paused" };
    await say("matching", `Run ${run} has started`);

    const read = await step.do("read and match the month", retry, async () => {
      const closed = await door.read(caller, "list_transactions", async (books) => (await books.statement(caller, period))?.closed ?? false);
      return { closed: closed.status === "OK" && closed.value, draft: await this.draft(door, caller, period, new Map()) };
    });
    if (read.closed) return { status: "closed", why: "The books already show it as closed" };

    if (read.draft.questions.length) {
      const asked = await step.do("ask the owner", retry, () => this.ask(id, caller, period, read.draft));
      if (asked > 0) {
        await step.do("send the questions", retry, () => wakeSender(this.env, companyId));
        await say("waiting_owner", `Asked the owner about ${read.draft.questions.map((q) => q.bankId).join(", ")}`);
        for (let round = 0; round <= REMINDERS; round += 1) {
          await step.waitForEvent(`answers, round ${round}`, { type: "answers", timeout: reminderMs }).catch(() => null); // time ran out
          const left = await step.do(`after round ${round}`, retry, () => this.remind(id, caller, round));
          if (left === 0) break;
          await step.do(`send reminders, round ${round}`, retry, () => wakeSender(this.env, companyId));
        }
      }
    }

    const posting = await step.do("decide on the entries", retry, () => this.decide(id, door, caller, period));
    const key = `close:${id}`;
    const proposed = await step.do("ask the reviewer", retry, async () => {
      const out = await door.propose(caller, "close_month", posting, key, { conversationId: `${PROCESS}${id}` });
      if (out.status === "PENDING") {
        await this.tx(companyId, (q) => message(q, companyId, { id: `approval-${out.proposalId}`, to: out.reviewerId, kind: "approval", ref: out.proposalId, body: `Please check ${period}` }));
      }
      return out;
    });
    if (proposed.status === "DENIED") return { status: "needs_person", why: `${proposed.code}: ${proposed.reason}` };
    const { proposalId } = proposed;
    await say("waiting_review", `Sent to ${proposed.reviewerId}`, proposalId);
    await step.do("send the approval link", retry, () => wakeSender(this.env, companyId));

    await step.waitForEvent("the review", { type: "review", timeout: approvalMs }).catch(() => null);
    // The event only woke us. What was decided is in the door's records.
    const review = await step.do("read the review", retry, () => this.readReview(id, door, caller, period, proposalId));
    if (review.status === "PENDING" || review.status === "EXPIRED") return { status: "expired", why: "Nobody reviewed it in time", evidence: proposalId };
    if (review.status === "REJECTED") return { status: "sent_back", why: `The reviewer sent it back: ${review.note || "no note"}`, evidence: proposalId };

    const paused = await step.do("is work paused?", retry, async () => {
      const now = await coordinator(this.env).paused(companyId);
      if (now) await door.withdraw(caller, proposalId, "Work was paused before it was posted");
      return now;
    });
    if (paused) return { status: "stopped", why: "Work was paused before posting. Nothing was posted", evidence: proposalId };

    await say("posting", "Approved, and being posted", proposalId);
    let out = await step.do("post", retry, () => this.post(door, caller, proposalId));
    for (let look = 1; out.status === "OUTCOME_UNKNOWN" && look <= 3; look += 1) {
      await step.sleep(`wait before look ${look}`, retryMs * 2 ** look);
      out = await step.do(`look for the posting, ${look}`, retry, () => this.post(door, caller, proposalId)); // by its key: it never posts again
    }
    if (out.status === "COMMITTED") return { status: "closed", why: "Posted and closed", evidence: proposalId };
    return { status: "needs_person", why: `${out.status}: ${out.reason}`, evidence: proposalId };
  }

  private async draft(door: Door, caller: Caller, period: string, answers: Answers): Promise<Draft> {
    const out = await door.read(caller, "match_lines", async (books) => {
      const [lines, documents, before, now, statement] = await Promise.all([
        books.listTransactions(caller, period), books.listOpenDocuments(caller),
        books.listEntries(caller, monthBefore(period)), books.listEntries(caller, period), books.statement(caller, period),
      ]);
      return buildMonth({ lines, documents, entries: [...before, ...now], currency: statement?.currency ?? "", rules: this.rules(), answers });
    });
    if (out.status !== "OK") throw new Error(out.reason);
    return out.value;
  }

  /** One question for each line nobody was asked about yet. Returns how many still wait for an answer. */
  private ask(id: string, { companyId, memberId }: Caller, period: string, { questions }: Draft): Promise<number> {
    return this.tx(companyId, async (q) => {
      for (const { bankId, question } of questions) {
        const questionId = `q-${id}-${bankId}`;
        const isNew = await q("INSERT INTO questions (company_id, question_id, subject, conversation_id, question) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING 1", [companyId, questionId, bankId, `${PROCESS}${id}`, question]);
        if (isNew.length) await message(q, companyId, { id: `${questionId}-0`, to: memberId, kind: "question", ref: questionId, body: question });
      }
      await observed(q, companyId, { matterId: period, key: `${id}:lines`, kind: "episode", topic: "lines", source: "bank", body: `${questions.length} lines had no match and no rule` });
      return waiting(q, questions.map((x) => x.bankId));
    });
  }

  /** After each wait: count what is left, and remind. After the last, what is left stays open. */
  private remind(id: string, { companyId, memberId }: Caller, round: number): Promise<number> {
    return this.tx(companyId, async (q) => {
      const mine = `${PROCESS}${id}`;
      const left = await q<{ question_id: string; question: string }>("SELECT question_id, question FROM questions WHERE conversation_id = $1 AND status = 'waiting' FOR UPDATE", [mine]);
      if (round === REMINDERS) {
        await q("UPDATE questions SET status = 'open' WHERE conversation_id = $1 AND status = 'waiting'", [mine]);
        return 0;
      }
      for (const x of left) {
        await q("UPDATE questions SET reminders = $1 WHERE question_id = $2", [round + 1, x.question_id]);
        await message(q, companyId, { id: `${x.question_id}-${round + 1}`, to: memberId, kind: "reminder", ref: x.question_id, body: x.question });
      }
      return left.length;
    });
  }

  /** The entries, built again with the owner's answers, and written in the case file before anyone is asked to sign. */
  private async decide(id: string, door: Door, caller: Caller, period: string) {
    const { companyId, memberId } = caller;
    const said = await this.tx(companyId, async (q) => {
      const lines = await q<{ question_id: string; subject: string; answer: string | null }>("SELECT question_id, subject, answer FROM questions WHERE status <> 'waiting' AND subject IN (SELECT bank_id FROM bank_lines WHERE period = $1)", [period]);
      for (const a of lines) {
        if (a.answer !== null) await reported(q, companyId, { matterId: period, key: `${id}:answer:${a.subject}`, kind: "claim", topic: `answer:${a.subject}`, source: memberId, body: a.answer, evidence: a.question_id });
      }
      return lines;
    });
    const draft = await this.draft(door, caller, period, new Map(said.map((a) => [a.subject, a.answer])));
    // Lines that arrived after the owner was asked: they go to the reviewer, not back to the start.
    const openLines = [...draft.openLines, ...draft.questions.map((q) => ({ bankId: q.bankId, why: "It arrived late, and the owner wasn't asked" }))];
    await this.tx(companyId, (q) =>
      observed(q, companyId, {
        matterId: period, key: `${id}:entries`, kind: "decision", topic: "entries", source: "process", rules: draft.rules,
        body: `Propose ${draft.entries.length} entries, and leave ${openLines.length} open. Read: the month's bank lines, open documents, entries so far, and ${said.length} answers`,
      }),
    );
    return { period, entries: draft.entries, openLines };
  }

  private async readReview(id: string, door: Door, caller: Caller, period: string, proposalId: string): Promise<{ status: string; note: string }> {
    await door.expire(caller, proposalId); // only if its time has passed
    const p = (await door.show(caller, proposalId))!;
    if (p.status === "PENDING") await door.withdraw(caller, proposalId, "Nobody reviewed it in time"); // the two clocks differ by a moment
    if (p.status === "APPROVED" || p.status === "REJECTED") {
      await this.tx(caller.companyId, async (q) => {
        const [when] = await q<{ at: Date }>("SELECT at FROM audit WHERE proposal_id = $1 AND kind = 'transition' ORDER BY audit_id DESC LIMIT 1", [proposalId]);
        await confirmed(q, caller.companyId, { matterId: period, key: `${id}:review`, kind: "episode", topic: "review", source: p.reviewerId, body: `${p.status}. ${p.note ?? ""}`.trim(), evidence: proposalId, happenedAt: when?.at });
      });
    }
    return { status: p.status, note: p.note ?? "" };
  }
}

const message = (q: Query, companyId: string, m: { id: string; to: string; kind: string; ref: string; body: string }) =>
  q("INSERT INTO outbox VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING", [companyId, m.id, m.to, m.kind, m.ref, m.body]);

const waiting = async (q: Query, subjects: string[]) => (await q("SELECT 1 FROM questions WHERE status = 'waiting' AND subject = ANY($1)", [subjects])).length;
