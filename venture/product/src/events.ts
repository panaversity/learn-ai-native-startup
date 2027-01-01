// Why: events from outside, checked and taken once; and our own, never lost and acted on once.
import { collect } from "./learning/experience.ts";
import { learning } from "./learning/rules.ts";
import { watchCanary } from "./learning/releases.ts";
import { startDream } from "./learning/dream.ts";
import { tellFounders, weekToTell } from "./founder-brief.ts";
import { reported, watchRenewal } from "./company/desk.ts";
import { resetSandbox } from "./sandbox.ts";
import { z } from "zod";
import { handleWhatsApp, type InMessage } from "./channels/whatsapp.ts";
import { sendWaiting, wakeSender } from "./channels/send.ts";
import { conversationName } from "./conversations.ts";
import { hex, hmac, sameText } from "./crypto.ts";
import { type CloseNews, forApps } from "./app-events.ts";
import { settleBills } from "./billing/billing.ts";
import { startClose, wakeForPerson } from "./closing/start.ts";
import { database, type Query } from "./db.ts";
import { tellOwners } from "./expense-list.ts";
import { openDoor } from "./doors.ts";
import { Day, Period } from "./dsor/port.ts";
import { logFailure, timed } from "./log.ts";
import { coordinator } from "./coordinator.ts";
import { Money } from "./money.ts";
import { connectionOf } from "./platform/connections.ts";
import { actingAs, definition } from "./platform/workers.ts";
import { forgetOld } from "./privacy/privacy.ts";
import { askForReview } from "./access.ts";
import { EVERYONE } from "./access-log.ts";
import { lookAt, tell } from "./alerts.ts";
import { expire, expireSignIns } from "./retention.ts";
import { forWebhooks, sendWebhooks } from "./platform/webhooks.ts";
import { insertUsage, type Usage } from "./usage.ts";

// In: the bank feed ----------------------------------------------------------

const TOLERANCE_MS = 5 * 60_000;
const BankFeed = z.strictObject({
  id: z.string().min(1).max(200),
  type: z.literal("bank_lines"),
  period: Period,
  lines: z.array(z.strictObject({ bankId: z.string().min(1).max(200), date: Day, money: Money, direction: z.enum(["in", "out"]), reference: z.string().max(500), isReversal: z.boolean() })).max(1000),
});

/** Each company's feed has a secret of its own (src/platform/connections.ts), so one shop's feed can't sign for another. */
export const signEvent = async (secret: string, body: string, at: number): Promise<string> => `t=${at},v1=${hex(await hmac(secret, `${at}.${body}`))}`;

async function signatureFits(env: Env, companyId: string, body: string, header: string): Promise<boolean> {
  const at = Number(/^t=(\d{1,16}),v1=[0-9a-f]+$/.exec(header)?.[1]);
  if (!at || Math.abs(Date.now() - at) > TOLERANCE_MS) return false;
  const secret = await connectionOf(env, companyId, "bank-feed");
  return secret !== null && sameText(await signEvent(secret, body, at), header);
}

export async function bankFeed(request: Request, env: Env, companyId: string): Promise<Response> {
  if (request.method !== "POST") return new Response("Not allowed", { status: 405 });
  const body = await request.text();
  if (!(await signatureFits(env, companyId, body, request.headers.get("x-closebook-signature") ?? ""))) return new Response("Bad signature", { status: 401 });
  let json: unknown;
  try { json = JSON.parse(body); } catch { return new Response("Not JSON", { status: 400 }); }
  const event = BankFeed.safeParse(json);
  if (!event.success) return new Response(z.prettifyError(event.error), { status: 400 });

  const { id, period, lines } = event.data;
  const db = database(env.DATABASE_URL);
  const seen = await db.tx(companyId, (q) => q("SELECT 1 FROM events_in WHERE source = 'bank-feed' AND event_id = $1", [id]));
  if (seen.length) return Response.json({ status: "already taken" });
  // Lines are kept once by the bank's own ID, so a crash before the next write, and a second delivery, do no harm.
  const out = await openDoor(env).receiveLines(companyId, period, lines, id);
  if (out.status === "DENIED" && out.code !== "PERIOD_CLOSED") return new Response(out.reason, { status: 503 }); // they send it again
  await db.tx(companyId, (q) => q("INSERT INTO events_in (company_id, source, event_id) VALUES ($1, 'bank-feed', $2) ON CONFLICT DO NOTHING", [companyId, id]));
  return Response.json({ status: out.status === "OK" ? "taken" : "refused: the month is closed" });
}

// Out: the outbox ------------------------------------------------------------

export type OurEvent = { companyId: string; eventId: string; type: string; payload: { period: string } | CloseNews };
export type Work =
  | ({ kind: "event" } & OurEvent)
  | { kind: "start_close"; companyId: string; memberId: string; period: string }
  | { kind: "whatsapp"; message: InMessage }
  | { kind: "reply"; companyId: string; conversationId: string; operationId: string; correlationId?: string }
  | { kind: "expense"; companyId: string; memberId: string; proposalId: string; correlationId?: string }
  | { kind: "usage"; companyId: string; row: Usage }
  | { kind: "people_changed"; companyId: string; memberId: string }
  | { kind: "sweep"; companyId: string }
  | { kind: "webhooks"; companyId: string }
  | { kind: "send"; companyId: string }
  | { kind: "expense_list"; companyId: string; week: string }
  | { kind: "dream"; companyId: string; week: string }
  | { kind: "report"; companyId: string; feedbackId: string }
  | { kind: "founder_brief"; week: string }
  | { kind: "sandbox" };

/** Call it in the transaction that makes the change, so that both happen or neither. */
export const recordEvent = (q: Query, companyId: string, e: { id: string; type: string; payload: OurEvent["payload"] }) =>
  q("INSERT INTO events_out (company_id, event_id, type, payload) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", [companyId, e.id, e.type, JSON.stringify(e.payload)]);

/** Sends what hasn't been sent. A crash after sending sends it again, and `deliver` ignores the second. */
export async function relay(env: Env, companyId: string): Promise<void> {
  const db = database(env.DATABASE_URL);
  const events = await db.tx(companyId, (q) => q<{ event_id: string; type: string; payload: OurEvent["payload"] }>("SELECT event_id, type, payload FROM events_out WHERE sent_at IS NULL ORDER BY event_id LIMIT 100"));
  for (const e of events) {
    await env.EVENTS.send({ kind: "event", companyId, eventId: e.event_id, type: e.type, payload: e.payload } satisfies Work);
    await db.tx(companyId, (q) => q("UPDATE events_out SET sent_at = now() WHERE event_id = $1", [e.event_id]));
  }
}

/** Acts on one of our events, once: noting it and acting on it are one transaction. */
export async function deliver(env: Env, e: OurEvent): Promise<void> {
  await database(env.DATABASE_URL).tx(e.companyId, async (q) => {
    const isNew = await q("INSERT INTO events_in (company_id, source, event_id) VALUES ($1, 'closebook', $2) ON CONFLICT DO NOTHING RETURNING 1", [e.companyId, e.eventId]);
    if (!isNew.length) return;
    if ("jobId" in e.payload) {
      await forWebhooks(q, e.companyId, e.eventId, e.type, e.payload);
      return forApps(q, e.companyId, e.eventId, e.type, e.payload);
    }
    if (e.type !== "month.closed") return;
    await q(
      `INSERT INTO outbox SELECT company_id, $1, member_id, $2, $3, $4 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING`,
      [`${e.type}:${e.payload.period}`, e.type, e.payload.period, `${e.payload.period} is closed and signed.`]);
  });
}

/** The accountant decided on an expense that came through an AI app, or on something from our own page. No conversation of ours waits for it, so code finishes it. */
async function finishExpense(env: Env, { companyId, memberId, proposalId }: Extract<Work, { kind: "expense" }>): Promise<void> {
  const [door, caller] = [openDoor(env), actingAs(definition("bookkeeper"), { companyId, memberId })];
  const p = await door.show(caller, proposalId);
  if (!p || p.status === "PENDING") return;
  const out = p.status === "REJECTED" ? { status: "REJECTED" as const } : await door.execute(caller, proposalId);
  const records = p.payload.posting.records;
  const what = records ? `the records for ${p.period}` : p.payload.posting.entries.map((e) => `${e.money.amount} ${e.money.currency}, ${e.description}`).join("; ");
  const body = out.status === "COMMITTED" ? `Recorded: ${what}.${records?.statement ? ` You can start the close of ${p.period} now.` : ""}`
    : out.status === "REJECTED" ? `Your accountant sent this back, so it isn't recorded: ${what}.${p.note ? ` Their note: ${p.note}` : ""}`
    : out.status === "OUTCOME_UNKNOWN" ? `We don't know yet whether this was recorded, and are checking: ${what}.`
    : `This wasn't recorded: ${what}. ${"reason" in out ? out.reason : ""}`;
  await database(env.DATABASE_URL).tx(companyId, (q) => q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ($1, $2, $3, 'expense', $4, $5) ON CONFLICT DO NOTHING", [companyId, `expense-${proposalId}-${out.status}`, memberId, proposalId, body]));
}

async function perform(work: Work, env: Env): Promise<void> {
  switch (work.kind) {
    case "event":
      await deliver(env, work);
      await env.EVENTS.send({ kind: "webhooks", companyId: work.companyId } satisfies Work); // apart, so that a slow address holds up nobody's message
      return wakeSender(env, work.companyId);
    case "start_close":
      await startClose(env, { companyId: work.companyId, memberId: work.memberId, via: "agent" }, work.period, { again: false, byPerson: false });
      return;
    case "whatsapp": return handleWhatsApp(env, work.message);
    case "expense":
      await finishExpense(env, work);
      return wakeSender(env, work.companyId);
    case "people_changed": return wakeForPerson(env, work.companyId, work.memberId);
    case "usage": return database(env.DATABASE_URL).tx(work.companyId, (q) => insertUsage(q, work.companyId, work.row));
    case "sweep": return relay(env, work.companyId).then(() => settleBills(env, work.companyId)).then(() => askForReview(env, work.companyId)).then(() => sendWaiting(env, work.companyId)).then(() => sendWebhooks(env, work.companyId)).then(() => forgetOld(env, work.companyId)).then(() => collect(env, work.companyId)).then(() => watchCanary(env, work.companyId)).then(() => watchRenewal(env, work.companyId)).then(() => expire(env, work.companyId)).finally(() => lookAt(env, work.companyId)); // also when the rest failed
    case "webhooks": return sendWebhooks(env, work.companyId);
    case "expense_list": return tellOwners(env, work.companyId, work.week);
    case "dream": return startDream(env, { companyId: work.companyId, week: work.week });
    case "report": return reported(env, work.companyId, work.feedbackId);
    case "sandbox": return resetSandbox(env).then(() => {});
    case "founder_brief": return tellFounders(env, work.week);
    case "send": return sendWaiting(env, work.companyId);
    case "reply": {
      const state = await env.CLOSEBOOK_WORKER.getByName(conversationName(work.companyId, work.conversationId)).reply(work.operationId);
      if (state === "done") return wakeSender(env, work.companyId);
      // An answer wakes it at once. The long delay is only for a wait that ends by itself.
      await env.EVENTS.send(work, { delaySeconds: state === "waiting" ? 43_200 : 5 });
    }
  }
}

/** The job this work belongs to, if it belongs to one. */
const jobIn = (work: Work): string | undefined =>
  "correlationId" in work ? work.correlationId : work.kind === "usage" ? work.row.correlationId : work.kind === "event" && "correlationId" in work.payload ? work.payload.correlationId : undefined;

const companyIn = (work: Work): string => ("companyId" in work ? work.companyId : EVERYONE);
const LATER_S = 3 * 3_600;

export async function consume(batch: MessageBatch<Work>, env: Env): Promise<void> {
  // What failed six times waits in a queue of its own, and is tried again for twelve days: each kind of work may run twice.
  const lost = batch.queue.endsWith("-failed");
  const one = async (message: Message<Work>) => {
    try {
      const correlationId = jobIn(message.body);
      await (correlationId ? timed("work", { companyId: companyIn(message.body), correlationId, name: message.body.kind }, () => perform(message.body, env)) : perform(message.body, env));
      message.ack();
    } catch (error) {
      logFailure(`${message.body.kind} failed and will be tried again`, error, jobIn(message.body));
      if (lost) await tell(env, companyIn(message.body), ["lost_work"]).catch((e: unknown) => logFailure("nobody could be told about lost work", e));
      message.retry({ delaySeconds: lost ? LATER_S : 30 });
    }
  };
  const isReply = (m: Message<Work>) => m.body.kind === "reply"; // these may wait for the model, so they don't hold up the rest
  const replies = Promise.all(batch.messages.filter(isReply).map(one));
  for (const message of batch.messages) if (!isReply(message)) await one(message);
  await replies;
}

// The schedule ---------------------------------------------------------------

export async function onSchedule(env: Env, cron: string, at: Date): Promise<void> {
  if (cron !== "0 6 * * *") {
    await coordinator(env).beat();
    const read = () => database(env.DATABASE_URL).tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids"));
    const all = await read().catch(() => scheduler.wait(5_000).then(read)).catch(async (error: unknown) => { // one hiccup wakes nobody
      await tell(env, EVERYONE, ["database"]);
      throw error;
    });
    await tell(env, EVERYONE, [], ["database"]);
    // Each shop is work of its own: one that fails, or a long list, holds up nobody.
    for (let from = 0; from < all.length; from += 100) await env.EVENTS.sendBatch(all.slice(from, from + 100).map((c) => ({ body: { kind: "sweep", companyId: c.company_id } satisfies Work })));
    return;
  }
  await expireSignIns(env).catch((error) => logFailure("old sign-ins couldn't be deleted", error)); // it must not hold up a close
  const shops = await database(env.DATABASE_URL).tx("", (q) => q<{ company_id: string; member_id: string; close_day: number }>("SELECT company_id, member_id, close_day FROM close_schedule"));
  if (env.SANDBOX_COMPANY) await env.EVENTS.send({ kind: "sandbox" } satisfies Work);
  await env.EVENTS.send({ kind: "founder_brief", week: weekToTell(at) } satisfies Work);
  if (at.getUTCDay() === 1) {
    const week = at.toISOString().slice(0, 10);
    const all = await database(env.DATABASE_URL).tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids"));
    for (const kind of learning(env) ? (["expense_list", "dream"] as const) : (["expense_list"] as const)) {
      for (let from = 0; from < all.length; from += 100) await env.EVENTS.sendBatch(all.slice(from, from + 100).map((c) => ({ body: { kind, companyId: c.company_id, week } satisfies Work })));
    }
  }
  const last = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  // "Has come", not "is today": a day we missed is caught up. Starting twice starts it once.
  for (const s of shops.filter((s) => s.close_day <= at.getUTCDate())) {
    await env.EVENTS.send({ kind: "start_close", companyId: s.company_id, memberId: s.member_id, period: last } satisfies Work);
  }
}
