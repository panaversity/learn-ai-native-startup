// Why: the case file of one shop's month. It says where the month stands, how it got there and how
// sure we are. Records are only added. It never gives permission to act: the door decides that.
import type { Query } from "../db.ts";
import type { Applied } from "../rules/rules.ts";

export type Status = "starting" | "matching" | "waiting_owner" | "waiting_review" | "posting" | "closed" | "sent_back" | "expired" | "stopped" | "needs_person" | "failed";
/** An owner can start the month again after one of these. */
export const ENDED: Status[] = ["sent_back", "expired", "stopped", "needs_person", "failed"];

/** Marks a proposal or a question as belonging to a process and not to a conversation. */
export const PROCESS = "process:";

type Origin = "observed" | "confirmed" | "reported" | "inferred";

type NewRecord = {
  matterId: string; key: string; kind: "episode" | "claim" | "decision"; topic: string; body: string;
  source: string; evidence?: string | undefined; rules?: Applied[]; happenedAt?: Date | undefined;
};

async function add(q: Query, companyId: string, origin: Origin, r: NewRecord): Promise<void> {
  await q("SELECT 1 FROM matters WHERE matter_id = $1 FOR UPDATE", [r.matterId]); // one writer at a time, so no correction is lost
  if ((await q("SELECT 1 FROM case_records WHERE record_key = $1", [r.key])).length) return; // a step that ran again
  await q(
    `INSERT INTO case_records (company_id, matter_id, record_key, kind, origin, source, topic, body, evidence, rules, supersedes, happened_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
       CASE WHEN $4 = 'episode' THEN NULL ELSE (SELECT max(record_id) FROM case_records WHERE matter_id = $2 AND topic = $7 AND kind = $4) END,
       COALESCE($11::timestamptz, now()))`,
    [companyId, r.matterId, r.key, r.kind, origin, r.source, r.topic, r.body.slice(0, 4000), r.evidence ?? null, JSON.stringify(r.rules ?? []), r.happenedAt ?? null]);
}

// The writer chooses one of these four, by where the fact came from. There is no way to pass an origin in.
/** From a system that is the authority on it: the bank, the books, the door. */
export const observed = (q: Query, companyId: string, r: NewRecord) => add(q, companyId, "observed", r);
/** By a person with the authority to say so, such as the reviewer's decision. */
export const confirmed = (q: Query, companyId: string, r: NewRecord) => add(q, companyId, "confirmed", r);
/** From anyone else: an owner's answer, an email. */
export const reported = (q: Query, companyId: string, r: NewRecord) => add(q, companyId, "reported", r);
/** By a model. */
export const inferred = (q: Query, companyId: string, r: NewRecord) => add(q, companyId, "inferred", r);

/** Moves the month on, and says so in the case file, in one transaction. */
export async function setStatus(q: Query, companyId: string, matterId: string, status: Status, o: { key: string; why: string; evidence?: string | undefined }): Promise<void> {
  await q("UPDATE matters SET status = $1 WHERE matter_id = $2", [status, matterId]);
  await q("UPDATE jobs SET status = $1, why = $2, changed_at = now() WHERE matter_id = $3 AND run = (SELECT run FROM matters WHERE matter_id = $3)", [status, o.why.slice(0, 1000), matterId]);
  await observed(q, companyId, { matterId, key: o.key, kind: "claim", topic: "status", source: "process", body: `${status}: ${o.why}`, evidence: o.evidence });
}

/** What a new worker, or a person, needs to pick the month up: records nothing has corrected since. */
export async function readCase(q: Query, matterId: string) {
  const [matter] = await q<{ status: Status; run: number }>("SELECT status, run FROM matters WHERE matter_id = $1", [matterId]);
  if (!matter) return null;
  const records = await q<{ kind: string; origin: Origin; source: string; topic: string; body: string; evidence: string | null; happened_at: Date }>(
    `SELECT kind, origin, source, topic, body, evidence, happened_at FROM case_records r
     WHERE matter_id = $1 AND NOT EXISTS (SELECT 1 FROM case_records n WHERE n.supersedes = r.record_id) ORDER BY record_id DESC LIMIT 60`, [matterId]);
  const waitingFor = await q<{ subject: string; question: string }>("SELECT subject, question FROM questions WHERE status = 'waiting' ORDER BY subject");
  return { ...matter, records: records.reverse(), waitingFor };
}
