// Why: events from outside, checked and taken once; and our own, never lost and acted on once.
import { z } from "zod";
import { startClose } from "./closing/start.ts";
import { database, type Query } from "./db.ts";
import { openDoor } from "./doors.ts";
import { Day, Period } from "./dsor/port.ts";
import { Money } from "./money.ts";

// In: the bank feed ----------------------------------------------------------

const TOLERANCE_MS = 5 * 60_000;
const BankFeed = z.strictObject({
  id: z.string().min(1).max(200),
  type: z.literal("bank_lines"),
  period: Period,
  lines: z.array(z.strictObject({ bankId: z.string().min(1).max(200), date: Day, money: Money, direction: z.enum(["in", "out"]), reference: z.string().max(500), isReversal: z.boolean() })).max(1000),
});

const hmac = async (key: ArrayBuffer | Uint8Array<ArrayBuffer>, text: string) => {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text));
};
const hex = (bytes: ArrayBuffer) => Buffer.from(bytes).toString("hex");

/** Each company has its own key, made from the secret and its ID, so one shop's feed can't sign for another. */
export async function signEvent(secret: string, companyId: string, body: string, at: number): Promise<string> {
  if (secret.length < 32) throw new Error("EVENT_SECRET must be at least 32 characters");
  const companyKey = await hmac(new TextEncoder().encode(secret), `company:${companyId}`);
  return `t=${at},v1=${hex(await hmac(companyKey, `${at}.${body}`))}`;
}

async function signatureFits(env: Env, companyId: string, body: string, header: string): Promise<boolean> {
  const at = Number(/^t=(\d{1,16}),v1=[0-9a-f]+$/.exec(header)?.[1]);
  if (!at || Math.abs(Date.now() - at) > TOLERANCE_MS) return false;
  const [right, given] = [await signEvent(env.EVENT_SECRET, companyId, body, at), header].map((s) => new TextEncoder().encode(s));
  return right!.length === given!.length && crypto.subtle.timingSafeEqual(right!, given!);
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

export type OurEvent = { companyId: string; eventId: string; type: string; payload: { period: string } };
export type Work = ({ kind: "event" } & OurEvent) | { kind: "start_close"; companyId: string; memberId: string; period: string };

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
    if (!isNew.length || e.type !== "month.closed") return;
    await q(
      `INSERT INTO outbox SELECT company_id, $1, member_id, $2, $3, $4 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING`,
      [`${e.type}:${e.payload.period}`, e.type, e.payload.period, `${e.payload.period} is closed and signed.`]);
  });
}

export async function consume(batch: MessageBatch<Work>, env: Env): Promise<void> {
  for (const message of batch.messages) {
    try {
      const work = message.body;
      if (work.kind === "event") await deliver(env, work);
      else await startClose(env, { companyId: work.companyId, memberId: work.memberId, via: "agent" }, work.period, { again: false });
      message.ack();
    } catch (error) {
      console.error("an event failed and will be tried again", error);
      message.retry({ delaySeconds: 30 });
    }
  }
}

// The schedule ---------------------------------------------------------------

export async function onSchedule(env: Env, cron: string, at: Date): Promise<void> {
  const shops = await database(env.DATABASE_URL).tx("", (q) => q<{ company_id: string; member_id: string; close_day: number }>("SELECT company_id, member_id, close_day FROM close_schedule"));
  if (cron === "0 6 * * *") {
    const last = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    // "Has come", not "is today": a day we missed is caught up. Starting twice starts it once.
    for (const s of shops.filter((s) => s.close_day <= at.getUTCDate())) {
      await env.EVENTS.send({ kind: "start_close", companyId: s.company_id, memberId: s.member_id, period: last } satisfies Work);
    }
    return;
  }
  for (const s of shops) await relay(env, s.company_id).catch((error) => console.error(`relay for ${s.company_id} failed`, error));
}
