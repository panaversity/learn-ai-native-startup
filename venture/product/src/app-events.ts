// Why: MCP Events. An AI app asks from time to time what happened, and gets only what this person must know.
// We keep no subscription, and send nothing to an address somebody names.
import { ProtocolError } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Db, Query } from "./db.ts";
import { may } from "./roles.ts";
import type { Tenant } from "./tenant.ts";

export type CloseNews = { period: string; jobId: string; count?: number; reviewerId?: string; status?: string; correlationId?: string };
type AppEvent = { title: string; description: string; summary(n: CloseNews): string };

/** The role for each is in `roles.ts`. A summary is ours: it never holds an amount, a name or a record's text. */
export const APP_EVENTS: Record<string, AppEvent> = {
  "close.waiting_for_you": { title: "Questions wait for you", description: "A month's close needs answers from the owner", summary: (n) => `${n.count === 1 ? "1 question waits" : `${n.count} questions wait`} for the owner about ${n.period}.` },
  "close.ready_to_approve": { title: "A month waits to be signed", description: "The accountant is asked to check and sign a month", summary: (n) => `${n.period} waits for you to check and sign.` },
  "close.ended": { title: "A close ended", description: "A month is closed, was sent back, or needs a person", summary: (n) => n.status === "closed" ? `${n.period} is closed and signed.` : n.status === "sent_back" ? `The accountant sent ${n.period} back.` : `The close of ${n.period} ended without closing it. See its status.` },
};

/** Puts one of our events where the right people's apps can collect it. Call it in the transaction that takes the event. */
export async function forApps(q: Query, companyId: string, eventId: string, name: string, news: CloseNews): Promise<void> {
  const event = APP_EVENTS[name];
  if (!event) return;
  await q("SELECT pg_advisory_xact_lock(hashtext($1))", [`member_events:${companyId}`]); // so no number appears after a later one was read
  const members = await q<{ member_id: string; role: Tenant["role"] }>("SELECT member_id, role FROM members WHERE active");
  for (const m of members.filter((m) => may(m.role, name) && (!news.reviewerId || news.reviewerId === m.member_id))) {
    await q(`INSERT INTO member_events (company_id, member_id, seq, event_id, name, period, job_id, summary)
      SELECT $1, $2, COALESCE(max(seq), 0) + 1, $3, $4, $5, $6, $7 FROM member_events WHERE member_id = $2 ON CONFLICT DO NOTHING`, [companyId, m.member_id, eventId, name, news.period, news.jobId, event.summary(news)]);
  }
}

const NoArguments = z.strictObject({});
const Payload = z.object({ period: z.string().describe("The month"), jobId: z.string().describe("For get_job_status"), summary: z.string() });
export const PollParams = z.object({ name: z.string(), arguments: NoArguments.optional(), cursor: z.string().regex(/^\d{1,9}$/).nullish(), maxAgeMs: z.int().min(0).optional(), maxEvents: z.int().min(1).optional() });

export const listEvents = (role: Tenant["role"]) => ({
  events: Object.entries(APP_EVENTS).filter(([name]) => may(role, name)).map(([name, { title, description }]) => ({ name, title, description, delivery: ["poll"], inputSchema: z.toJSONSchema(NoArguments), payloadSchema: z.toJSONSchema(Payload) })),
});

const MOST = 50;
type Row = { seq: number; event_id: string; period: string; job_id: string; summary: string; at: Date };

export async function pollEvents(db: Db, { caller: { companyId, memberId }, role }: Tenant, p: z.infer<typeof PollParams>) {
  if (!Object.hasOwn(APP_EVENTS, p.name)) throw new ProtocolError(-32023, "There is no such event", { kind: "event" });
  if (!may(role, p.name)) throw new ProtocolError(-32024, "This person's role doesn't get this event");
  const most = Math.min(p.maxEvents ?? MOST, MOST);
  return db.tx(companyId, async (q) => {
    const [{ last }] = (await q<{ last: number }>("SELECT COALESCE(max(seq), 0) AS last FROM member_events WHERE member_id = $1", [memberId])) as [{ last: number }];
    const from = p.cursor == null ? last : Number(p.cursor);
    const base = { nextPollMs: 60_000, truncated: from > last };
    if (from >= last) return { ...base, events: [], cursor: String(last), hasMore: false };
    const all = await q<Row>("SELECT seq, event_id, period, job_id, summary, at FROM member_events WHERE member_id = $1 AND name = $2 AND seq > $3 ORDER BY seq", [memberId, p.name, from]);
    const fresh = p.maxAgeMs === undefined ? all : all.filter((e) => e.at.getTime() >= Date.now() - p.maxAgeMs!);
    const sent = fresh.slice(0, most);
    const hasMore = fresh.length > most;
    return {
      ...base, truncated: fresh.length < all.length, hasMore, cursor: String(hasMore ? sent.at(-1)!.seq : last),
      events: sent.map((e) => ({ eventId: e.event_id, name: p.name, timestamp: e.at.toISOString(), data: { period: e.period, jobId: e.job_id, summary: e.summary } })),
    };
  });
}
