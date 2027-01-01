// Why: writes down what happened in each finished job, once, so that the worker can learn from what people corrected.
// It is made from the records, by code, and every text goes through the privacy filter before it is kept.
import { ENDED, PROCESS } from "../closing/case-file.ts";
import { database } from "../db.ts";
import { hex } from "../crypto.ts";
import { mask } from "../privacy/privacy.ts";
import { LEARN, type Signal, type Voice } from "./rules.ts";

type Finished = { id: string; correlation_id: string; work: "message" | "close"; release: number | null; worker: string; worker_version: number; asked: string; did: string; signals: Signal[] | null; judged: string | null; cost_usd: string | null; at: Date };

// A job that still waits for a decision isn't finished: what the person decides is the best part of it.
const FINISHED = `
  SELECT x.*,
    (SELECT u.outcome FROM usage u WHERE u.correlation_id = x.correlation_id AND u.part = 'review' ORDER BY u.at DESC LIMIT 1) AS judged,
    (SELECT CASE WHEN bool_or(u.cost_usd IS NULL) THEN NULL ELSE coalesce(sum(u.cost_usd), 0) END FROM usage u WHERE u.correlation_id = x.correlation_id AND u.part = 'model') AS cost_usd
  FROM (
    SELECT 'message:' || a.assignment_id AS id, a.correlation_id, 'message' AS work, a.release, a.worker, a.worker_version, a.request AS asked, a.outcome AS did, a.created_at AS at,
      jsonb_build_array(jsonb_build_object('from', (SELECT role FROM members m WHERE m.member_id = a.member_id), 'text', a.request)) ||
        coalesce((SELECT jsonb_agg(jsonb_build_object('from', 'reviewer', 'text', p.note)) FROM proposals p WHERE p.correlation_id = a.correlation_id AND p.note <> ''), '[]') AS signals
    FROM assignments a WHERE a.outcome IS NOT NULL
    UNION ALL
    SELECT 'close:' || j.job_id, j.correlation_id, 'close', NULL, j.worker, j.worker_version, 'Close ' || j.matter_id, j.status || ': ' || j.why, j.started_at,
      coalesce((SELECT jsonb_agg(jsonb_build_object('from', s.who, 'text', s.said)) FROM (
        SELECT 'document' AS who, 'Bank text: ' || l.reference AS said, q.question_id AS n FROM questions q JOIN bank_lines l ON l.bank_id = q.subject WHERE q.conversation_id = $2 || j.job_id AND q.status = 'answered'
        UNION ALL SELECT 'owner', 'About the bank text ' || coalesce(l.reference, q.subject) || ': ' || q.answer, q.question_id FROM questions q LEFT JOIN bank_lines l ON l.bank_id = q.subject WHERE q.conversation_id = $2 || j.job_id AND q.status = 'answered'
        UNION ALL SELECT 'reviewer', p.note, p.proposal_id FROM proposals p WHERE p.correlation_id = j.correlation_id AND p.note <> '' ORDER BY n) s), '[]')
    FROM jobs j WHERE j.status = ANY($1)) x
  WHERE NOT EXISTS (SELECT 1 FROM experience e WHERE e.experience_id = x.id)
    AND NOT EXISTS (SELECT 1 FROM proposals p WHERE p.correlation_id = x.correlation_id AND p.status IN ('PENDING', 'APPROVED', 'EXECUTING', 'OUTCOME_UNKNOWN'))
  ORDER BY x.at LIMIT 20`;

/** The same job always falls on the same side, however often it is asked. */
export async function heldOut(id: string): Promise<boolean> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  return parseInt(hex(hash).slice(0, 8), 16) % LEARN.heldOutOneIn === 0;
}

/** Called every ten minutes for each shop. If the filter is down nothing is kept, and the next time it is tried again. */
export async function collect(env: Env, companyId: string): Promise<number> {
  const db = database(env.DATABASE_URL);
  const jobs = await db.tx(companyId, (q) => q<Finished>(FINISHED, [[...ENDED, "closed"], PROCESS]));
  for (const j of jobs) {
    const clean = (text: string) => mask(env, "learn", companyId, text.slice(0, 2_000));
    const signals: Signal[] = [];
    for (const s of j.signals ?? []) signals.push({ from: (s.from ?? "viewer") as Voice, text: await clean(s.text) }); // somebody who left counts as nobody
    const [asked, did] = [await clean(j.asked), await clean(j.did)];
    await db.tx(companyId, async (q) => q(
      `INSERT INTO experience (company_id, experience_id, correlation_id, work, worker, worker_version, asked, did, judged, signals, cost_usd, held_out, at, release)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) ON CONFLICT DO NOTHING`,
      [companyId, j.id, j.correlation_id, j.work, j.worker, j.worker_version, asked, did, j.judged, JSON.stringify(signals), j.cost_usd, await heldOut(j.id), j.at, j.release]));
  }
  return jobs.length;
}
