// Why: the monthly close, as a durable process. Each step's result is saved, it can wait for days,
// and no model decides what happens next.
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { coordinator } from "../coordinator.ts";
import { may } from "../roles.ts";
import { database, type Db, type Query } from "../db.ts";
import { openDoor, WAITS } from "../doors.ts";
import type { Door, Outcome } from "../dsor/door.ts";
import { MONTH_HOLDS } from "../dsor/operations.ts";
import type { Caller, LedgerPort } from "../dsor/port.ts";
import { recordEvent, relay } from "../events.ts";
import { logFailure, logJob, timed } from "../log.ts";
import { actingAs, assign, definition } from "../platform/workers.ts";
import { insertUsage } from "../usage.ts";
import { admittedRules, type Rule } from "../rules/rules.ts";
import { type Answers, buildMonth, type Draft } from "./build.ts";
import { confirmed, observed, PROCESS, reported, setStatus, type Status } from "./case-file.ts";
import { wakeSender } from "../channels/send.ts";
import type { CloseParams } from "./start.ts";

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

  override async run(event: Readonly<WorkflowEvent<CloseParams>>, steps: WorkflowStep): Promise<{ status: Status }> {
    const { companyId, period, correlationId } = event.payload;
    const step = watched(steps, { companyId, correlationId });
    const id = event.instanceId;
    let end: End;
    try {
      end = await this.close(event.payload, id, step);
    } catch (error) {
      logFailure(`close ${id} failed`, error, correlationId);
      end = { status: "failed", why: "A step kept failing. Nothing more will happen until someone starts it again" };
    }
    // The status, the case file and the event are one transaction: all of them happen, or none.
    await step.do("write down how it ended", async () => {
      await this.tx(companyId, async (q) => {
        await setStatus(q, companyId, period, end.status, { key: `${id}:end`, why: end.why, evidence: end.evidence });
        if (end.status === "closed") await recordEvent(q, companyId, { id: `closed:${id}`, type: "month.closed", payload: { period } });
        else if (end.status !== "stopped") {
          // To every owner: the one who started it may be the one who left.
          const owners = await q<{ member_id: string }>("SELECT member_id FROM members WHERE role = 'owner' AND active");
          for (const o of owners) await message(q, companyId, { id: `${id}:end:${o.member_id}`, to: o.member_id, kind: `close.${end.status}`, ref: period, body: end.why });
        }
        await recordEvent(q, companyId, { id: `ended:${id}`, type: "close.ended", payload: { period, jobId: id, status: end.status, correlationId } });
        await insertUsage(q, companyId, { key: `process:${id}`, correlationId, job: id, part: "process", work: "close", by: { worker: "closer", workerVersion: definition("closer", event.payload.workerVersion).version } }); // it uses no model
      });
      logJob("close.status", { companyId, correlationId, job: id, status: end.status });
    });
    await step.do("let go of the month", () => coordinator(this.env).release(companyId, period, id));
    await step.do("send the event and the messages", () => relay(this.env, companyId).then(() => wakeSender(this.env, companyId)));
    return { status: end.status };
  }

  private tx<T>(companyId: string, work: (q: Query) => Promise<T>): Promise<T> {
    return database(this.env.DATABASE_URL).tx(companyId, work);
  }

  private async close({ companyId, memberId, period, run, correlationId, workerVersion }: CloseParams, id: string, step: WorkflowStep): Promise<End> {
    const caller = actingAs(definition("closer", workerVersion), { companyId, memberId });
    const { approvalMs, reminderMs, retryMs } = this.waits();
    const retry = { retries: { limit: 5, delay: retryMs, backoff: "exponential" as const } };
    const door = openDoor(this.env, { rules: this.rules(), ...(this.ledger && { ledger: this.ledger }), approvalMs });
    const stillAllowed = (when: string) => step.do(`still allowed? ${when}`, retry, () => this.gone(door, caller));
    const say = (status: Status, why: string, evidence?: string) =>
      step.do(`status: ${status}`, retry, async () => {
        await this.tx(companyId, (q) => setStatus(q, companyId, period, status, { key: `${id}:${status}`, why, evidence }));
        logJob("close.status", { companyId, correlationId, job: id, status });
      });

    const may = await step.do("take the month", retry, async () => (await this.atWork(companyId)) ? coordinator(this.env).begin(companyId, period, id) : ("stopped" as const));
    if (may !== "ok") return { status: "stopped", why: may === "locked" ? "Another process holds this month" : "New work is paused" };
    await say("matching", `Run ${run} has started`);

    const read = await step.do("read and match the month", retry, async () => {
      const statement = await door.read(caller, "list_transactions", async (books) => ({ found: await books.statement(caller, period) }));
      const found = statement.status === "OK" ? statement.value.found : null;
      const draft = await this.draft(door, caller, period, new Map());
      const lines = draft.entries.length + draft.openLines.length + draft.questions.length;
      return { closed: found?.closed ?? false, empty: statement.status === "OK" && !found && !lines, lines, draft: lines > MONTH_HOLDS ? null : draft };
    });
    if (read.closed) return { status: "closed", why: "The books already show it as closed" };
    // Records that arrive a moment later would else reach the accountant without the owner being asked.
    if (read.empty) return { status: "needs_person", why: `There is no bank statement for ${period} yet. Bring in its records, and start it again` };
    const first = read.draft;
    if (!first) return { status: "needs_person", why: `${period} has ${read.lines} lines to book, and one close holds ${MONTH_HOLDS}. Nobody was asked anything` };

    if (first.questions.length) {
      const asked = await step.do("ask the owner", retry, () => this.ask(id, caller, period, first, correlationId));
      if (asked > 0) {
        await step.do("send the questions", retry, () => this.send(companyId));
        await say("waiting_owner", `Asked the owner about ${first.questions.map((q) => q.bankId).join(", ")}`);
        for (let round = 0; round <= REMINDERS; round += 1) {
          await this.waitFor(step, `answers, round ${round}`, "answers", reminderMs, async () => !!(await this.gone(door, caller)) || (await this.unanswered(id, companyId)) === 0);
          const gone = await stillAllowed(`After round ${round}`);
          if (gone) return { status: "needs_person", why: gone };
          const left = await step.do(`after round ${round}`, retry, () => this.remind(id, caller, round));
          if (left === 0) break;
          await step.do(`send reminders, round ${round}`, retry, () => wakeSender(this.env, companyId));
        }
      }
    }

    const gone = await stillAllowed("Before it goes to the accountant");
    if (gone) return { status: "needs_person", why: gone };
    const posting = await step.do("decide on the entries", retry, () => this.decide(id, door, caller, period));
    const key = `close:${id}`;
    const proposed = await step.do("ask the reviewer", retry, async () => {
      const out = await door.propose(caller, "close_month", posting, key, { conversationId: `${PROCESS}${id}`, correlationId });
      if (out.status === "PENDING") {
        await this.tx(companyId, async (q) => {
          await message(q, companyId, { id: `approval-${out.proposalId}`, to: out.reviewerId, kind: "approval", ref: out.proposalId, body: `Please check ${period}` });
          await recordEvent(q, companyId, { id: `ready:${id}`, type: "close.ready_to_approve", payload: { period, jobId: id, reviewerId: out.reviewerId, correlationId } });
        });
      }
      return out;
    });
    if (proposed.status === "DENIED") return { status: "needs_person", why: `${proposed.code}: ${proposed.reason}` };
    const { proposalId } = proposed;
    await say("waiting_review", `Sent to ${proposed.reviewerId}`, proposalId);
    await step.do("send the approval link", retry, () => this.send(companyId));

    await this.waitFor(step, "the review", "review", approvalMs, async () => (await door.show(caller, proposalId))?.status !== "PENDING" || !!(await this.gone(door, caller, proposed.reviewerId)));
    // The event only woke us. What was decided is in the door's records.
    const review = await step.do("read the review", retry, () => this.readReview(id, door, caller, period, proposalId));
    if (review.status === "INVALIDATED") return { status: "needs_person", why: review.note, evidence: proposalId };
    if (review.status === "PENDING" || review.status === "EXPIRED") return { status: "expired", why: "Nobody reviewed it in time", evidence: proposalId };
    if (review.status === "REJECTED") return { status: "sent_back", why: `The reviewer sent it back: ${review.note || "no note"}`, evidence: proposalId };

    const stop = await step.do("may it still be posted?", retry, async (): Promise<End | null> => {
      const paused = (await coordinator(this.env).paused(companyId)) || !(await this.atWork(companyId));
      const left = await this.gone(door, caller, proposed.reviewerId);
      if (!paused && !left) return null;
      await door.withdraw(caller, proposalId, left ?? "Work was paused before it was posted");
      return left ? { status: "needs_person", why: left, evidence: proposalId } : { status: "stopped", why: "Work was paused before posting. Nothing was posted", evidence: proposalId };
    });
    if (stop) return stop;

    await say("posting", "Approved, and being posted", proposalId);
    let out = await step.do("post", retry, () => this.post(door, caller, proposalId));
    for (let look = 1; out.status === "OUTCOME_UNKNOWN" && look <= 3; look += 1) {
      await step.sleep(`wait before look ${look}`, retryMs * 2 ** look);
      out = await step.do(`look for the posting, ${look}`, retry, () => this.post(door, caller, proposalId)); // by its key: it never posts again
    }
    if (out.status === "COMMITTED") return { status: "closed", why: "Posted and closed", evidence: proposalId };
    return { status: "needs_person", why: `${out.status}: ${out.reason}`, evidence: proposalId };
  }

  /** False once an owner paused this worker. */
  private async atWork(companyId: string): Promise<boolean> {
    return (await this.tx(companyId, (q) => assign(q, companyId, "close"))) !== null;
  }

  /** Our own events, and then what waits in the outbox. */
  private send(companyId: string): Promise<void> {
    return relay(this.env, companyId).then(() => wakeSender(this.env, companyId));
  }

  /** Waits until it is done or the time runs out. An event only wakes it: one that changed nothing uses up no reminder and ends no review. */
  private async waitFor(step: WorkflowStep, name: string, type: "answers" | "review", ms: number, done: () => Promise<boolean>): Promise<void> {
    const until = await step.do(`${name}: until when`, async () => Date.now() + ms);
    for (let look = 0; ; look += 1) {
      const left = await step.do(`${name}: time left, look ${look}`, async () => until - Date.now());
      if (left <= 0) return;
      const woke = await step.waitForEvent(`${name}, look ${look}`, { type, timeout: left }).then(() => true, () => false); // false: time ran out
      if (!woke || (await step.do(`${name}: done, look ${look}`, done))) return;
    }
  }

  private unanswered(id: string, companyId: string): Promise<number> {
    return this.tx(companyId, async (q) => (await q("SELECT 1 FROM questions WHERE conversation_id = $1 AND status = 'waiting'", [`${PROCESS}${id}`])).length);
  }

  /** Why it can't go on for these people, or null. Somebody may have left while it waited. */
  private async gone(door: Door, caller: Caller, reviewerId?: string): Promise<string | null> {
    const role = await door.role(caller, caller.memberId);
    if (!role || !may(role, "start_close")) return "The person who started this is no longer an owner here. An owner can start it again";
    if (reviewerId && (await door.role(caller, reviewerId)) !== "reviewer") return "The accountant who was asked to sign no longer has that role here. Invite one if you need to, and start it again";
    return null;
  }

  private async draft(door: Door, caller: Caller, period: string, answers: Answers, bills = new Set<string>()): Promise<Draft> {
    const out = await door.read(caller, "match_lines", async (books) => {
      const [lines, documents, before, now, statement] = await Promise.all([
        books.listTransactions(caller, period), books.listOpenDocuments(caller),
        books.listEntries(caller, monthBefore(period)), books.listEntries(caller, period), books.statement(caller, period),
      ]);
      return buildMonth({ lines, documents, entries: [...before, ...now], currency: statement?.currency ?? "", rules: this.rules(), answers, bills });
    });
    if (out.status !== "OK") throw new Error(out.reason);
    return out.value;
  }

  /** One question for each line nobody was asked about yet. Returns how many still wait for an answer. */
  private ask(id: string, { companyId, memberId }: Caller, period: string, { questions }: Draft, correlationId: string): Promise<number> {
    return this.tx(companyId, async (q) => {
      for (const { bankId, question } of questions) {
        const questionId = `q-${id}-${bankId}`;
        const isNew = await q("INSERT INTO questions (company_id, question_id, subject, conversation_id, question) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING 1", [companyId, questionId, bankId, `${PROCESS}${id}`, question]);
        // An earlier run may have asked, and ended before the answer came. This run waits for it now.
        const [taken] = isNew.length ? [] : await q<{ question_id: string }>("UPDATE questions SET conversation_id = $1 WHERE subject = $2 AND status = 'waiting' AND conversation_id LIKE 'process:%' AND conversation_id <> $1 RETURNING question_id", [`${PROCESS}${id}`, bankId]);
        if (isNew.length || taken) await message(q, companyId, { id: `${questionId}-0`, to: memberId, kind: "question", ref: taken?.question_id ?? questionId, body: question });
      }
      await observed(q, companyId, { matterId: period, key: `${id}:lines`, kind: "episode", topic: "lines", source: "bank", body: `${questions.length} lines had no match and no rule` });
      const count = await waiting(q, questions.map((x) => x.bankId));
      if (count) await recordEvent(q, companyId, { id: `waiting:${id}`, type: "close.waiting_for_you", payload: { period, jobId: id, count, correlationId } });
      return count;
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
      const lines = await q<{ question_id: string; subject: string; answer: string | null; bill: string | null }>("SELECT question_id, subject, answer, bill FROM questions WHERE status <> 'waiting' AND subject IN (SELECT bank_id FROM bank_lines WHERE period = $1)", [period]);
      for (const a of lines) {
        if (a.answer !== null) await reported(q, companyId, { matterId: period, key: `${id}:answer:${a.subject}`, kind: "claim", topic: `answer:${a.subject}`, source: memberId, body: a.answer, evidence: a.question_id });
      }
      return lines;
    });
    const draft = await this.draft(door, caller, period, new Map(said.map((a) => [a.subject, a.answer])), new Set(said.filter((a) => a.bill).map((a) => a.subject)));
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
    let p = (await door.show(caller, proposalId))!;
    const gone = p.status === "PENDING" || p.status === "APPROVED" ? await this.gone(door, caller, p.reviewerId) : null;
    if (gone) {
      await door.withdraw(caller, proposalId, gone);
      p = (await door.show(caller, proposalId))!;
    }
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

/** The same steps, and each writes down how long it took. A step that is skipped because its result was saved writes nothing. */
function watched(step: WorkflowStep, job: { companyId: string; correlationId: string }): WorkflowStep {
  const run = (name: string, ...rest: unknown[]) => {
    const work = rest.pop() as () => Promise<unknown>;
    return (step.do as (...args: unknown[]) => Promise<unknown>)(name, ...rest, () => timed("close.step", { ...job, name }, work));
  };
  return { do: run, sleep: (name: string, ms: number) => step.sleep(name, ms), waitForEvent: (name: string, o: Parameters<WorkflowStep["waitForEvent"]>[1]) => step.waitForEvent(name, o) } as unknown as WorkflowStep;
}

const message = (q: Query, companyId: string, m: { id: string; to: string; kind: string; ref: string; body: string }) =>
  q("INSERT INTO outbox VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING", [companyId, m.id, m.to, m.kind, m.ref, m.body]);

const waiting = async (q: Query, subjects: string[]) => (await q("SELECT 1 FROM questions WHERE status = 'waiting' AND subject = ANY($1)", [subjects])).length;
