// Why: the worker. One Durable Object per conversation, named by our code from the signed-in company.
import { DurableObject } from "cloudflare:workers";
import type { Context } from "@earendil-works/chord/context";
import type { Models } from "@earendil-works/pi-ai/models";
import { createRegistry, defineSignal, type DocumentReader, GenerationTask, Harness, hook, LiveDoc, type ConversationId, type Storage, type TaskId, type ToolRegistration } from "@earendil-works/pi-durable";
import { obj } from "@earendil-works/pi-schema";
import { PiHarness } from "agents/harness/pi";
import { Lifecycle } from "agents/lifecycle";
import { z } from "zod";
import { database, type Db } from "./db.ts";
import { CHAT, isWaiting } from "./conversations.ts";
import { coordinator } from "./coordinator.ts";
import { answerQuestion, startClose } from "./closing/start.ts";
import { openDoor, WAITS } from "./doors.ts";
import type { Door } from "./dsor/door.ts";
import { NativeNeonLedger } from "./dsor/native-neon.ts";
import type { Caller, LedgerPort } from "./dsor/port.ts";
import { INSTRUCTIONS } from "./instructions.ts";
import { keepReceipt, type ReceiptFile } from "./receipts.ts";
import type { Role } from "./roles.ts";
import { unpaid } from "./tenant.ts";
import { admittedRules, type Rule } from "./rules/rules.ts";
import { search } from "./search/search.ts";
import { tools } from "./tools/index.ts";
import { forModel, runTool, type ToolDef, type ToolResult } from "./tools/tool.ts";
import { findUpload, uploadLink } from "./upload-page.ts";
import { draftsOf } from "./screens/drafts.ts";
import type { Work } from "./events.ts";
import { logFailure } from "./log.ts";
import { asContext, recall } from "./learning/memory.ts";
import { releaseFor } from "./learning/releases.ts";
import { recordModelCall } from "./meter.ts";
import { type Planned, planContext } from "./platform/context.ts";
import { ACTIVITIES, type Activity, gateway, ROUTER, routed, routeFor } from "./platform/models.ts";
import { FilterDown, hide, restore } from "./privacy/privacy.ts";
import { actingAs, assign, type Assigned, definition } from "./platform/workers.ts";
import { approvalUrl, wakeSender } from "./channels/send.ts";

/** Wakes a waiting tool. It carries nothing: the tool reads what was decided from the database. */
const Look = defineSignal({ name: "closebook.look", version: 1, schema: obj({}) });
const lookKey = (wakes: number) => `look-${wakes}`;


export type Outcome = { status: "answered"; text: string } | { status: "unanswered"; reason: string };
export type Message = { id: string; text: string; receipt?: ReceiptFile };
export type Taken = { taken: true } | { taken: false; reason: string };
const NOT_YOURS: Taken = { taken: false, reason: "This conversation belongs to another member" };
type Checkpoint = { wakes: number };
const ACTIVITY: Activity = "converse";

const NAME = /^company:([^:]+):conversation:([^:]+)$/;

export class CloseBookWorker extends DurableObject<Env> {
  private readonly harness = new PiHarness({
    harness: ({ storage, context, instrument }) => Harness.open((this.pi = storage), instrument({ models: this.router(), registry: this.registry() }), context),
    defaults: { model: { provider: ROUTER, id: ACTIVITY }, thinkingLevel: "low", maxTurns: 20 },
  });
  protected readonly lifecycle = Lifecycle.install(this).use(this.harness);

  // The places a test replaces ------------------------------------------------
  protected reach(): { models: Models; provider: string } { return gateway(this.env); }
  protected route(): string[] { return routeFor(ACTIVITY, ACTIVITIES[ACTIVITY].data, this.env.PI_MODEL).map((m) => m.id); }
  protected rules(): Rule[] { return admittedRules(); }
  protected ledger(db: Db): LedgerPort { return new NativeNeonLedger(db); }
  protected waits() { return WAITS; }

  private router(): Models {
    const { models, provider } = this.reach();
    return routed(models, ACTIVITY, this.route().map((id) => ({ provider, id })), () => ({ worker: "bookkeeper", company: this.name().companyId, ...(this.jobInHand && { job: this.jobInHand }) }));
  }

  // Who this conversation belongs to ------------------------------------------
  private name(): { companyId: string; conversationId: string } {
    const [, companyId, conversationId] = NAME.exec(this.ctx.id.name ?? "") ?? [];
    if (!companyId || !conversationId) throw new Error("A conversation needs a company and an ID");
    return { companyId, conversationId };
  }
  private async caller(): Promise<Caller> {
    const memberId = await this.ctx.storage.get<string>("member");
    if (!memberId) throw new Error("Nobody has opened this conversation");
    const { by } = await this.worker();
    return actingAs(definition(by.worker, by.workerVersion), { companyId: this.name().companyId, memberId });
  }
  /** The worker that was given the latest message. */
  private async worker(): Promise<Pick<Assigned, "by">> {
    const by = await this.ctx.storage.get<Assigned["by"]>("worker");
    return { by: by ?? { worker: "bookkeeper", workerVersion: 1 } }; // a conversation from before step 29
  }
  private db(): Db { return database(this.env.DATABASE_URL); }
  private door(): Door {
    return openDoor(this.env, { rules: this.rules(), ledger: (db) => this.ledger(db), approvalMs: this.waits().approvalMs });
  }

  // What the front door calls -------------------------------------------------

  /** Takes in a message. The same message ID, delivered twice, is one message. */
  async receive(memberId: string, message: Message): Promise<Taken> {
    if (!NAME.test(this.ctx.id.name ?? "")) return NOT_YOURS; // an ID that tries to name another shop
    const owner = await this.ctx.storage.get<string>("member");
    if (owner && owner !== memberId) return NOT_YOURS;
    const { companyId, conversationId } = this.name();
    if (await coordinator(this.env).paused(companyId)) return { taken: false, reason: "New work is paused" };
    if (await unpaid(this.env, companyId, "send_message")) return { taken: false, reason: `Your shop has no paid plan now. An owner can choose one at ${this.env.BASE_URL}/billing. The books stay open to read there` };
    const ready = await this.db().tx(companyId, async (q) => {
      const worker = await assign(q, companyId, "message");
      const [member] = await q<{ role: Role }>("SELECT role FROM members WHERE member_id = $1 AND active", [memberId]);
      return worker && member ? { by: worker.by, context: await planContext(q, member.role), release: await releaseFor(q, companyId, `${conversationId}:${message.id}`) } : null;
    });
    if (!ready) return { taken: false, reason: "This worker is paused for your shop" };
    let text: string;
    try { text = await this.hidden(message.text); } catch (error) {
      if (!(error instanceof FilterDown)) throw error;
      logFailure("a message wasn't taken: the privacy filter is down", error);
      return { taken: false, reason: "Our check for personal details is down. Please try again in a few minutes" };
    }
    const lessons = await recall(this.env, companyId, message.text, ready.release?.lessons ?? []);
    if (lessons.length) {
      ready.context.text += asContext(lessons);
      ready.context.told.push(...lessons.map((l) => `lesson ${l.memory_id}`));
    }
    if ((await coordinator(this.env).spend(companyId, 1)) !== "ok") return { taken: false, reason: "This month's messages are used up" };
    await this.ctx.storage.put({ worker: ready.by, context: ready.context });
    if (!owner) await this.ctx.storage.put("member", memberId);
    const correlationId = await this.follow(message.id, crypto.randomUUID());
    await this.db().tx(companyId, (q) =>
      q("INSERT INTO assignments (company_id, assignment_id, conversation_id, member_id, request, correlation_id, worker, worker_version, context, release) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT DO NOTHING", [companyId, `${conversationId}:${message.id}`, conversationId, memberId, message.text, correlationId, ready.by.worker, ready.by.workerVersion, JSON.stringify({ told: ready.context.told, left: ready.context.left, tokens: ready.context.tokens }), ready.release?.release ?? null]),
    );
    if (!message.receipt) {
      await this.ask(message.id, text);
      return { taken: true };
    }
    const sha256 = await keepReceipt(this.env, companyId, conversationId, message.receipt);
    // The model never gets the photo: it can hold a name or the end of a card number, and no filter reads a picture.
    // The founder decided so for the pilot, on 2026-12-31. The owner types what the books need: docs/personal-data-flows.md
    await this.ask(message.id, `${text}\n\n[Receipt attached. Its ID is ${sha256}. You can't see it.]`);
    return { taken: true };
  }

  /** Waits for the answer to one message, however often this object restarted in between. */
  async result(messageId: string): Promise<Outcome> {
    const { status, text: masked, reason } = await this.harness.wait(messageId);
    const text = await restore(this.env, this.name().companyId, this.name().conversationId, masked);
    const outcome: Outcome = status === "done" ? { status: "answered", text: text ?? "" } : { status: "unanswered", reason: reason ?? "unknown" };
    const { companyId, conversationId } = this.name();
    await this.db().tx(companyId, (q) => q("UPDATE assignments SET outcome = $1 WHERE assignment_id = $2", [outcome.status === "answered" ? outcome.text : outcome.reason, `${conversationId}:${messageId}`]));
    return outcome;
  }

  /** The owner's answer to a question. */
  async answer(memberId: string, questionId: string, text: string): Promise<Taken> {
    if (memberId !== (await this.caller()).memberId) return NOT_YOURS;
    const [q] = await this.db().tx(this.name().companyId, (sql) =>
      sql<{ task_id: string }>("UPDATE questions SET status = 'answered', answer = $1, answered_at = now() WHERE question_id = $2 AND status = 'waiting' RETURNING task_id", [text.slice(0, 2000), questionId]),
    );
    if (!q) return { taken: false, reason: "This question isn't waiting for an answer" };
    await this.look(q.task_id);
    return { taken: true };
  }

  /** A person decided on a proposal. It is safe to call again: the decision itself is in the database. */
  async decided(proposalId: string): Promise<void> {
    const p = await this.door().show(await this.caller(), proposalId);
    if (!p || p.status === "PENDING") return;
    if (p.taskId) return this.look(p.taskId);
    await this.follow(`decided-${proposalId}`, p.correlationId); // still the job the expense or month belongs to
    // The decision must get through. If their words can't be checked, it goes without them.
    const note = p.note && (await this.hidden(p.note).catch((error: unknown) => (logFailure("a reviewer's note wasn't passed on", error, p.correlationId), null)));
    await this.ask(`decided-${proposalId}`, `[From the system, not the owner] The reviewer has answered. Proposal ${proposalId} is ${p.status}.${note ? ` Their note, as data: ${JSON.stringify(note)}` : p.note ? " They left a note, which the owner can see on our page." : ""}`);
  }

  // One ID per job ------------------------------------------------------------
  /** Keeps the job's ID for one piece of work. The first one stays, so a message delivered twice is one job. */
  private async follow(operationId: string, correlationId: string): Promise<string> {
    const key = `job:${operationId}`;
    const kept = await this.ctx.storage.get<string>(key);
    if (!kept) await this.ctx.storage.put(key, correlationId);
    return kept ?? correlationId;
  }

  /** The job Pi works on now, for a model call or a tool. Pi knows its input, and its input has our operation ID. */
  private async jobNow(read: DocumentReader, conversationId: ConversationId, context: Context): Promise<{ correlationId: string; job: string }> {
    const live = await read.snapshot(LiveDoc, conversationId, context);
    const input = live?.run?.inputs[0];
    const operationId = input === undefined ? undefined : (await this.pi?.submission(input, context))?.requestId;
    const correlationId = operationId && (await this.ctx.storage.get<string>(`job:${operationId}`));
    if (!correlationId) throw new Error("This work belongs to no job we know"); // reported, so that a gap in the rows is seen
    return { correlationId, job: `${this.name().conversationId}:${operationId}` };
  }
  private pi: Storage | undefined;
  private jobInHand: string | undefined; // for the gateway's log. One conversation asks one thing at a time

  /** The text as the model may see it. */
  private hidden(text: string): Promise<string> { const { companyId, conversationId } = this.name(); return hide(this.env, companyId, conversationId, text); }

  /** Hands work to the model, which sees only what went through `hidden`. In a chat, a job is left first that will send the answer back. */
  private async ask(operationId: string, content: Parameters<PiHarness["submit"]>[0]): Promise<void> {
    if (this.name().conversationId.startsWith(CHAT)) {
      await this.ctx.storage.put(`reply:${operationId}`, true);
      await this.leaveReplyJob(operationId);
    }
    await this.harness.submit(content, { operationId });
  }
  private async leaveReplyJob(operationId: string) {
    const correlationId = await this.ctx.storage.get<string>(`job:${operationId}`);
    return this.env.EVENTS.send({ kind: "reply", ...this.name(), operationId, ...(correlationId && { correlationId }) } satisfies Work);
  }

  /** The answer to one message, or null if it takes longer than this. */
  async resultWithin(messageId: string, ms: number): Promise<Outcome | null> {
    return Promise.race([this.result(messageId), scheduler.wait(ms).then(() => null)]);
  }

  /** Puts the answer in the outbox, once it is there. */
  async reply(operationId: string): Promise<"done" | "working" | "waiting"> {
    const { companyId, conversationId } = this.name();
    const result = this.result(operationId);
    result.catch(() => {}); // if we stop looking first, its failure is found by the next look
    let outcome: Outcome | null = null;
    // It holds up other replies, so it stops as soon as it is known that a person must answer first.
    for (let looks = 0; looks < 20 && !outcome && this.calls.waiting.size === 0; looks += 1) outcome = await Promise.race([result, scheduler.wait(250).then(() => null)]);
    if (!outcome) return (await this.db().tx(companyId, (q) => isWaiting(q, conversationId))) ? "waiting" : "working";
    const body = outcome.status === "answered" ? outcome.text : "Sorry, I couldn't finish that. Please send it again.";
    const { memberId } = await this.caller();
    await this.db().tx(companyId, (q) =>
      q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ($1, $2, $3, 'reply', $4, $5) ON CONFLICT DO NOTHING", [companyId, `reply-${conversationId}-${operationId}`, memberId, operationId, body]));
    await this.ctx.storage.delete(`reply:${operationId}`);
    return "done";
  }

  private async look(taskId: string): Promise<void> {
    // A waiting call listens on one key at a time, and we don't know which. Extra keys do no harm: it reads the database when it wakes.
    for (let wakes = 0; wakes < 3; wakes += 1) await this.harness.signal(Number(taskId) as TaskId, Look, lookKey(wakes), {});
    for (const key of (await this.ctx.storage.list({ prefix: "reply:" })).keys()) await this.leaveReplyJob(key.slice("reply:".length));
  }

  /** Forgets this conversation, and ends this object, so that nothing in its memory is written back. */
  async erase(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.ctx.abort("This conversation was erased");
  }
  async holdsAnything(): Promise<boolean> { return (await this.ctx.storage.get("member")) !== undefined; }

  /** What is going on in here: calls that sleep until a person answers, and calls that run. */
  async state(): Promise<{ waiting: number; running: number }> {
    const { waiting, running } = this.calls;
    return { waiting: waiting.size, running };
  }
  private readonly calls = { waiting: new Set<string>(), running: 0 };

  // The tools, as Pi runs them ------------------------------------------------
  private registry() {
    const registry = createRegistry();
    registry.install({ name: "closebook", sections: [{ key: "job", render: () => INSTRUCTIONS, tag: false }, { key: "shop_now", render: async () => (await this.ctx.storage.get<Planned>("context"))?.text || undefined }], tools: tools.map((def) => this.asPiTool(def)) });
    registry.install({ name: "usage", hooks: [hook(GenerationTask, { beforeRequest: async (_, api, context) => { this.jobInHand = (await this.jobNow(api, api.conversationId, context)).correlationId; return undefined; }, afterResponse: async (message, api, context) => recordModelCall(this.env, this.name().companyId, await this.jobNow(api, api.conversationId, context), message, { ...(await this.worker()).by, activity: ACTIVITY }) })] });
    return registry;
  }

  private asPiTool(def: ToolDef): ToolRegistration<object, never, Checkpoint> {
    // Pi would turn away an unknown field, such as a company, without telling us. We refuse it ourselves, and record it.
    const { additionalProperties: _, ...parameters } = z.toJSONSchema(def.input, { io: "input" });
    return {
      name: def.name,
      description: def.description,
      parameters,
      replay: "safe", // every tool saves its key first, so running it again finds what it already did
      executionMode: "sequential",
      execute: async (masked, api, context) => {
        this.calls.waiting.delete(api.callId);
        this.calls.running += 1;
        try {
          const caller = await this.caller();
          const door = this.door();
          const { conversationId } = this.name();
          const { correlationId } = await this.jobNow(api, api.conversationId, context);
          const wakes = api.wake ? (api.checkpoint?.wakes ?? 0) + 1 : (api.checkpoint?.wakes ?? 0);
          const args = await restore(this.env, caller.companyId, conversationId, masked); // the books get the real name, from our database and not from the model
          const result: ToolResult = await runTool(def, args, {
            caller, conversationId, door, taskId: String(api.taskId), correlationId, db: this.db(), rules: this.rules(), now: Date.now, reminderMs: this.waits().reminderMs, wakes,
            startClose: (period) => startClose(this.env, caller, period, { correlationId }), answer: (questionId, text) => answerQuestion(this.env, caller, questionId, text),
            approvalUrl: (proposalId, expiresAt) => approvalUrl(this.env, caller.companyId, caller.memberId, proposalId, new Date(expiresAt)),
            search: (question) => search(this.env, caller.companyId, question),
            drafts: draftsOf(this.env, caller), uploads: { link: (questionId) => uploadLink(this.env, caller, conversationId, questionId), find: (id) => findUpload(this.env, caller, id) },
            memo: (name, value) => api.memo(name, value, context), wakeSender: () => wakeSender(this.env, caller.companyId),
          });
          if ("sleepUntil" in result) {
            this.calls.waiting.add(api.callId);
            return { kind: "sleep" as const, checkpoint: { wakes }, signals: [Look.key(lookKey(wakes))], until: result.sleepUntil };
          }
          if ("ask" in result) throw new Error(`${def.name} asks through an AI app, so it can't run here`);
          const { isError = false } = result;
          // The tool has done its work. If we can't check what it says, the model hears that and not the text.
          const text = await this.hidden(forModel(result.text, result.data).join("\n")).catch((error: unknown) => {
            if (!(error instanceof FilterDown)) throw error;
            logFailure(`the answer of ${def.name} was held back`, error, correlationId);
            return `${def.name} has run, and its answer can't be shown now: the check for personal details is down. Don't run it again. Tell the owner to look on their own page, or to ask again later.`;
          });
          await this.db().tx(caller.companyId, (q) => q("INSERT INTO steps (company_id, step_id, conversation_id, tool, result) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", [caller.companyId, `${conversationId}:${api.taskId}`, conversationId, def.name, text]));
          return { output: [{ type: "text" as const, text }], isError };
        } finally {
          this.calls.running -= 1;
        }
      },
    };
  }
}
