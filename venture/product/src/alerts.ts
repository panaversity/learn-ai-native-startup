// Why: tells the founder what a customer would feel, before the customer does. It counts, and never reads a record.
// The alarms live in the coordinator and not in the database, so that they also work when the database is away.
import { EVERYONE } from "./access-log.ts";
import { coordinator } from "./coordinator.ts";
import { database, type Query } from "./db.ts";
import { mail } from "./email.ts";
import { logFailure } from "./log.ts";

/** What each alarm means. The runbook (docs/runbook.md) has a chapter for each `see`. */
export const ALARMS = {
  database: { says: "The database can't be reached, so nothing works", see: 1 },
  late_message: { says: "Messages to people wait for more than half an hour", see: 2 },
  lost_work: { says: "Work failed six times. It is tried again every three hours", see: 2 },
  stuck_close: { says: "A month has been in our hands for over an hour", see: 3 },
  failed_close: { says: "A month stopped because of a fault of ours", see: 3 },
  unknown_result: { says: "We don't know whether something was booked", see: 3 },
  no_approvals: { says: "An accountant tries to decide, and is refused again and again", see: 3 },
  worse_release: { says: "People corrected a new release of lessons more often, and code took it back", see: 5 },
  late_ticket: { says: "Something at our own desk wasn't taken in time", see: 6 },
  late_deletion: { says: "A shop left over 90 days ago, and its books are still here", see: 8 },
  dear_jobs: { says: "A job costs over three times what it did last week", see: 4 },
} as const;
export type Alarm = keyof typeof ALARMS;

const FOUND: Record<Exclude<Alarm, "database" | "lost_work">, string> = {
  // A message that WhatsApp holds until the person writes again isn't late: we asked them to.
  late_message: "SELECT 1 FROM outbox WHERE sent_at IS NULL AND nudged_at IS NULL AND created_at < now() - interval '30 minutes'",
  stuck_close: "SELECT 1 FROM jobs WHERE status IN ('starting', 'matching', 'posting') AND changed_at < now() - interval '1 hour'",
  failed_close: "SELECT 1 FROM jobs WHERE status = 'failed' AND changed_at > now() - interval '1 day'",
  unknown_result: "SELECT 1 FROM proposals p WHERE status IN ('EXECUTING', 'OUTCOME_UNKNOWN') AND NOT EXISTS (SELECT 1 FROM audit a WHERE a.proposal_id = p.proposal_id AND a.at > now() - interval '1 hour')",
  no_approvals: "SELECT 1 FROM audit WHERE operation = 'decide' AND outcome = 'DENY' AND at > now() - interval '1 hour' OFFSET 2",
  worse_release: "SELECT 1 FROM releases WHERE status = 'rolled_back' AND ended_by = 'code' AND ended_at > now() - interval '1 day'",
  late_ticket: "SELECT 1 FROM tickets WHERE due_at < now() AND taken_at IS NULL",
  late_deletion: "SELECT 1 FROM left_shops WHERE books_until < now()",
  // Five jobs at least, so that one long talk isn't an alarm.
  dear_jobs: `SELECT 1 FROM (SELECT at > now() - interval '1 day' AS fresh, sum(cost_usd) / count(DISTINCT job) AS each, count(DISTINCT job) AS n FROM usage WHERE part = 'model' AND at > now() - interval '8 days' GROUP BY 1) d
    HAVING max(each) FILTER (WHERE fresh AND n >= 5) > 3 * max(each) FILTER (WHERE NOT fresh AND n >= 5)`,
};

export async function findAlarms(q: Query): Promise<Alarm[]> {
  const found: Alarm[] = [];
  for (const [alarm, sql] of Object.entries(FOUND)) if ((await q(`${sql} LIMIT 1`)).length) found.push(alarm as Alarm);
  return found;
}

/** Looks at one shop. Every ten minutes, from the sweep. */
export async function lookAt(env: Env, companyId: string): Promise<void> {
  const found = await database(env.DATABASE_URL).tx(companyId, findAlarms);
  await tell(env, companyId, found, Object.keys(FOUND) as Alarm[]);
}

/** Rings for `found`, and lets go of the others in `asked`. One email for each kind in an hour, however many shops it is. */
export async function tell(env: Env, companyId: string, found: Alarm[], asked: Alarm[] = found): Promise<void> {
  const ring = await coordinator(env).ring(companyId, found, asked);
  for (const { alarm, shops } of ring) {
    const { says, see } = ALARMS[alarm as Alarm];
    console.error(JSON.stringify({ event: "alert", alarm, companyId, shops, at: Date.now() }));
    if (!env.ALERT_EMAIL) continue;
    const where = companyId === EVERYONE ? "Everywhere" : `${shops} ${shops === 1 ? "shop" : "shops"}, first ${companyId}`;
    await mail.send(env, { to: env.ALERT_EMAIL, subject: `CloseBook: ${says}`, text: `${says}.\n${where}.\n\nWhat to do: docs/runbook.md, chapter ${see}.\nTo stop all new work: npm run stop -- stop all` })
      .catch(async (error: unknown) => {
        logFailure("an alert couldn't be sent", error);
        await coordinator(env).unring(alarm); // so that the next look tries again
      });
  }
}

const STALE_MS = 30 * 60_000;
let last = { at: 0, ok: false, why: "" };
/** For a watcher outside our own cloud, and for nobody else's eyes: it says only whether we are well. */
export async function health(env: Env): Promise<Response> {
  if (Date.now() - last.at > 10_000) {
    const [db, beat] = await Promise.all([
      database(env.DATABASE_URL).tx("", (q) => q("SELECT 1")).then(() => true, () => false),
      coordinator(env).lastBeat().catch(() => 0),
    ]);
    last = { at: Date.now(), ok: db && Date.now() - beat < STALE_MS, why: !db ? "database" : "schedule" };
  }
  return Response.json(last.ok ? { ok: true } : { ok: false, part: last.why }, { status: last.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
