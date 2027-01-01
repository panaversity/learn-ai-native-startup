// Why: our own company runs on the platform it sells. Two workers of ours do the first part of support and of renewals,
// behind the same walls as a customer's: they are signed in to our company, so the database shows them no shop's rows.
// Plain code hands them what one job needs. What each may do, and whom it calls, is in docs/internal-workers.md.
import { sendWaiting } from "../channels/send.ts";
import { coordinator } from "../coordinator.ts";
import { database } from "../db.ts";
import { standingOf } from "../billing/plans.ts";
import { openDoor } from "../doors.ts";
import { logFailure } from "../log.ts";
import { actingAs, assign, type Assigned, type Work } from "../platform/workers.ts";
import type { Role } from "../roles.ts";
import { ask, sort, type Sorted, UNSORTED } from "./triage.ts";

const HOUR = 3_600_000;
/** Who is called, by role in our company, and by when they have it in hand. No line: nobody is called, and it waits for Monday. */
export const CALLS: Record<string, { role: Role; hours: number }> = {
  S1: { role: "owner", hours: 1 },
  S2: { role: "owner", hours: 4 },
  renewal: { role: "owner", hours: 72 },
};
/** How long before a shop's time runs out somebody prepares the talk with it. */
export const RENEW_DAYS = 14;

type Ticket = { id: string; kind: "report" | "renewal"; shop: string; correlationId: string };

/** The worker for this work, and the person it works for: an owner of ours. */
async function onDuty(env: Env, work: Work): Promise<{ who: Assigned | null; caller: Parameters<typeof actingAs>[1] } | null> {
  const companyId = env.OUR_COMPANY;
  if (!companyId) return null;
  return database(env.DATABASE_URL).tx(companyId, async (q) => {
    const [boss] = await q<{ member_id: string }>("SELECT member_id FROM members WHERE role = 'owner' AND active ORDER BY member_id LIMIT 1");
    if (!boss) return null;
    return { who: await assign(q, companyId, work), caller: { companyId, memberId: boss.member_id } };
  });
}

/** Writes it down and calls the person, once, however often this runs. */
async function put(env: Env, companyId: string, t: Ticket, { level, why }: { level: string; why: string }, worker: string): Promise<void> {
  const call = CALLS[level];
  await database(env.DATABASE_URL).tx(companyId, async (q) => {
    const isNew = await q(`INSERT INTO tickets (company_id, ticket_id, kind, shop, correlation_id, level, why, worker, due_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING RETURNING 1`,
      [companyId, t.id, t.kind, t.shop, t.correlationId, level, why, worker, call ? new Date(Date.now() + call.hours * HOUR) : null]);
    if (!isNew.length || !call) return;
    await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT $1, $2 || ':' || member_id, member_id, 'desk', $2, $3 FROM members WHERE role = $4 AND active ON CONFLICT DO NOTHING",
      [companyId, t.id, `${level === "renewal" ? "A renewal" : `A report, ${level}`}. ${why}. Please take it within ${call.hours} ${call.hours === 1 ? "hour" : "hours"}: ${env.BASE_URL}/desk`, call.role]);
  });
}

/** A customer's report. Our code reads that one report in their shop, and shows the worker its text and nothing else of theirs. */
export async function takeReport(env: Env, shop: string, feedbackId: string): Promise<void> {
  const duty = await onDuty(env, "report");
  if (!duty) return;
  const { who, caller } = duty;
  const ours = caller.companyId;
  const t: Ticket = { id: `report:${feedbackId}`, kind: "report", shop, correlationId: `report-${feedbackId}` };
  const db = database(env.DATABASE_URL);
  if ((await db.tx(ours, (q) => q("SELECT 1 FROM tickets WHERE ticket_id = $1", [t.id]))).length) return; // the model isn't paid twice
  const [report] = await db.tx(shop, (q) => q<{ kind: string; body: string }>("SELECT kind, body FROM feedback WHERE feedback_id = $1", [feedbackId]));
  if (!report) return; // it was erased in the meantime
  if (!who || (await coordinator(env).paused(ours))) return put(env, ours, t, sortedByRule(report.body), "nobody: the worker is paused");

  const [door, as] = [openDoor(env), actingAs(who.def, caller)];
  const named = `${who.by.worker}@${who.by.workerVersion}`;
  const sorted = await door.read(as, "sort_report", async () => {
    try { return sort(await ask(env, ours, who.by, { correlationId: t.correlationId, job: t.id }, { kind: report.kind, text: report.body }), report.body); } catch (error) {
      logFailure("a report couldn't be sorted", error, t.correlationId);
      return sortedByRule(report.body);
    }
  });
  if (sorted.status !== "OK") return put(env, ours, t, sortedByRule(report.body), "nobody: it was refused");
  await file(env, as, t, sorted.value, named);
}
const sortedByRule = (text: string): Sorted => sort("", text) ?? UNSORTED;

/** To write it down the worker needs that right too. Without it, a person is called all the same. */
async function file(env: Env, as: ReturnType<typeof actingAs>, t: Ticket, found: { level: string; why: string }, named: string): Promise<void> {
  const out = await openDoor(env).read(as, "file_ticket", () => put(env, as.companyId, t, found, named));
  if (out.status !== "OK") await put(env, as.companyId, t, UNSORTED, "nobody: it was refused");
}

/** Looks whether a shop's trial, or its days with a bill that isn't paid, run out soon. A bill by transfer is late after a week, not on its first day. Only real shops: made-up ones never renew. */
export async function watchRenewal(env: Env, shop: string, now = Date.now()): Promise<void> {
  if (!env.OUR_COMPANY || shop === env.OUR_COMPANY) return;
  const s = await database(env.DATABASE_URL).tx(shop, async (q) => ((await q("SELECT 1 FROM companies WHERE counted")).length ? standingOf(q, now) : null));
  if (!s?.until || !s.mayStart || s.until.getTime() - now > (s.status === "due" ? RENEW_DAYS / 2 : RENEW_DAYS) * 24 * HOUR) return;
  const duty = await onDuty(env, "renewal");
  if (!duty) return;
  const day = s.until.toISOString().slice(0, 10);
  const why = s.status === "trial" ? `The trial ends on ${day}. Prepare the talk: the contract of success, and what went wrong` : `${s.status === "due" ? "A bill isn't paid" : "A payment failed"}, and new work stops on ${day}`;
  const t: Ticket = { id: `renewal:${shop}:${day}`, kind: "renewal", shop, correlationId: `renewal-${shop}-${day}` };
  if (!duty.who) return put(env, duty.caller.companyId, t, { level: "renewal", why }, "nobody: the worker is paused");
  await file(env, actingAs(duty.who.def, duty.caller), t, { level: "renewal", why }, `${duty.who.by.worker}@${duty.who.by.workerVersion}`);
}

/** The queue's way in. The person hears of it at once, and not at the next look. */
export async function reported(env: Env, shop: string, feedbackId: string): Promise<void> {
  await takeReport(env, shop, feedbackId);
  if (env.OUR_COMPANY) await sendWaiting(env, env.OUR_COMPANY);
}
