// Why: a lesson reaches the worker only in a numbered release. A new one is tried on one job in ten. If people correct
// it more often than the one before, code takes it back. Only a person lets one in, or gives it to every job.
import { database, type Query } from "../db.ts";
import { hex } from "../crypto.ts";
import { INSTRUCTIONS_VERSION } from "../instructions.ts";
import { logJob } from "../log.ts";
import { WORKERS } from "../platform/workers.ts";
import { type Lesson, Not } from "./memory.ts";
import { refusal } from "./rules.ts";

/** Proposed by the AI. The founder sets them: docs/releases.md. */
export const CANARY = {
  /** One job in so many gets the new release. */
  oneIn: 10,
  /** Judged jobs of the canary before anything is concluded. */
  enough: 5,
  /** Taken back when so much more of its judged jobs were corrected than of the others. 0.2 is twenty in a hundred. */
  worse: 0.2,
} as const;

export type Manifest = {
  lessons: (Lesson & { gate: string })[];
  /** What every shop shared at that moment. It is released with the code: docs/releases.md. */
  shared: { instructions: string; workers: string[]; rules: string[] };
  why: string;
};
type Row = { release: number; manifest: Manifest; status: string };

/** Which release does this job? The same job always gets the same answer. */
export async function releaseFor(q: Query, companyId: string, assignmentId: string): Promise<{ release: number; lessons: Lesson[] } | null> {
  const live = await q<Row>("SELECT release, manifest, status FROM releases WHERE company_id = $1 AND status IN ('canary', 'current')", [companyId]);
  const canary = live.find((r) => r.status === "canary");
  const chosen = canary && (await inCanary(`${companyId}:${canary.release}:${assignmentId}`)) ? canary : live.find((r) => r.status === "current");
  return chosen ? { release: chosen.release, lessons: chosen.manifest.lessons } : null;
}
export async function inCanary(key: string): Promise<boolean> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return parseInt(hex(hash).slice(0, 8), 16) % CANARY.oneIn === 0;
}

export type Side = { jobs: number; judged: number; corrected: number; usdEach: number | null };
/** The canary's jobs beside all others of the same shop since it began. */
export async function compare(q: Query, companyId: string): Promise<{ release: number; canary: Side; rest: Side } | null> {
  const [c] = await q<{ release: number }>("SELECT release FROM releases WHERE company_id = $1 AND status = 'canary'", [companyId]);
  if (!c) return null;
  const sides = await q<{ mine: boolean } & Side>(
    `SELECT e.release IS NOT DISTINCT FROM $2 AS mine, count(*)::int AS jobs, count(e.judged)::int AS judged, count(*) FILTER (WHERE e.judged = 'corrected')::int AS corrected, avg(e.cost_usd)::float AS "usdEach"
     FROM experience e WHERE e.company_id = $1 AND e.work = 'message' AND e.at >= (SELECT made_at FROM releases WHERE company_id = $1 AND release = $2) GROUP BY 1`, [companyId, c.release]);
  const side = (mine: boolean): Side => { const s = sides.find((x) => x.mine === mine); return { jobs: s?.jobs ?? 0, judged: s?.judged ?? 0, corrected: s?.corrected ?? 0, usdEach: s?.usdEach ?? null }; };
  return { release: c.release, canary: side(true), rest: side(false) };
}
const share = (s: Side) => (s.judged ? s.corrected / s.judged : 0);
export type Finding = "too early" | "worse" | "no worse";
export function finding({ canary, rest }: { canary: Side; rest: Side }): Finding {
  if (canary.judged < CANARY.enough) return "too early";
  return share(canary) - share(rest) >= CANARY.worse - 1e-9 ? "worse" : "no worse";
}

/** Every ten minutes for each shop, after its finished jobs were written down. */
export async function watchCanary(env: Env, companyId: string): Promise<void> {
  await database(env.DATABASE_URL).tx(companyId, async (q) => {
    const seen = await compare(q, companyId);
    if (!seen || finding(seen) !== "worse") return;
    const why = `People corrected ${seen.canary.corrected} of its ${seen.canary.judged} judged jobs, and ${seen.rest.corrected} of ${seen.rest.judged} without it`;
    await q("UPDATE releases SET status = 'rolled_back', ended_at = now(), ended_by = 'code', why = $3 WHERE company_id = $1 AND release = $2 AND status = 'canary'", [companyId, seen.release, why]);
    logJob("release.rolled_back", { companyId, correlationId: `release-${seen.release}`, release: seen.release });
  });
}

// What only a person's own run may do, with the tables' owner's login -----------------------------------------

/** All lessons a person approved and nobody retired, as the next release. It begins as a canary. */
export async function make(q: Query, companyId: string, by: "founder", why: string, rules: string[]): Promise<number> {
  await q("SELECT pg_advisory_xact_lock(hashtextextended('releases:' || $1, 0))", [companyId]);
  if ((await q("SELECT 1 FROM releases WHERE company_id = $1 AND status = 'canary'", [companyId])).length) throw new Not("A release is being tried already. Promote it or roll it back first");
  const lessons = await q<Lesson & { gate: string }>("SELECT m.memory_id, m.version, m.body, c.why AS gate FROM memory m JOIN candidates c USING (company_id, candidate_id) WHERE m.company_id = $1 AND m.status = 'active' ORDER BY m.memory_id", [companyId]);
  const [now] = await q<Row>("SELECT manifest FROM releases WHERE company_id = $1 AND status = 'current'", [companyId]);
  if (JSON.stringify(now?.manifest.lessons ?? []) === JSON.stringify(lessons)) throw new Not("Nothing changed since the current release");
  const manifest: Manifest = { lessons, shared: { instructions: INSTRUCTIONS_VERSION, workers: WORKERS.filter((w) => w.life === "live").map((w) => `${w.name}@${w.version}`), rules }, why };
  const [r] = await q<{ release: number }>("INSERT INTO releases (company_id, release, manifest, status, approved_by) SELECT $1, 1 + coalesce(max(release), 0), $2, 'canary', $3 FROM releases WHERE company_id = $1 RETURNING release", [companyId, JSON.stringify(manifest), by]);
  return r!.release;
}

/** Gives the canary to every job. `canariesPass`: whether the privacy canaries of step 31 passed just now. */
export async function promote(q: Query, companyId: string, canariesPass: boolean): Promise<number> {
  const seen = await compare(q, companyId);
  if (!seen) throw new Not("No release is being tried");
  if (!canariesPass) throw new Not("The privacy canaries fail. Nothing is promoted until they pass");
  const found = finding(seen);
  if (found !== "no worse") throw new Not(found === "worse" ? "It does worse than the rest. Roll it back" : `Too early: ${seen.canary.judged} judged jobs, and it needs ${CANARY.enough}`);
  const [{ manifest }] = (await q<Row>("SELECT manifest FROM releases WHERE company_id = $1 AND release = $2", [companyId, seen.release])) as [Row];
  // Looked at again: what counts as personal may have grown since the lesson was proposed.
  for (const l of manifest.lessons) if (/person|decide/.test(refusal({ kind: "lesson", text: l.body, evidence: ["1", "2", "3"] }, ["1", "2", "3"].map((id) => ({ experience_id: id, correlation_id: id, work: "message", judged: "accepted", signals: [] }))) ?? "")) throw new Not(`Lesson ${l.memory_id} holds something it may not`);
  await q("UPDATE releases SET status = 'replaced', ended_at = now() WHERE company_id = $1 AND status = 'current'", [companyId]);
  await q("UPDATE releases SET status = 'current' WHERE company_id = $1 AND release = $2", [companyId, seen.release]);
  await q("UPDATE candidates SET status = 'released' WHERE company_id = $1 AND candidate_id = ANY($2) AND status = 'approved'", [companyId, manifest.lessons.map((l) => l.memory_id)]);
  return seen.release;
}

/** One command, from the next job on: ends the canary if there is one, or else puts the release before in place. */
export async function rollBack(q: Query, companyId: string): Promise<string> {
  const [canary] = await q<Row>("UPDATE releases SET status = 'rolled_back', ended_at = now(), ended_by = 'founder', why = 'by hand' WHERE company_id = $1 AND status = 'canary' RETURNING release", [companyId]);
  if (canary) return `Release ${canary.release} is no longer tried`;
  const [bad] = await q<Row>("UPDATE releases SET status = 'rolled_back', ended_at = now(), ended_by = 'founder', why = 'by hand' WHERE company_id = $1 AND status = 'current' RETURNING release", [companyId]);
  if (!bad) throw new Not("This shop has no release");
  const [before] = await q<Row>("UPDATE releases SET status = 'current', ended_at = NULL WHERE company_id = $1 AND release = (SELECT max(release) FROM releases WHERE company_id = $1 AND status = 'replaced') RETURNING release", [companyId]);
  return `Release ${bad.release} is taken back. ${before ? `Release ${before.release} does the work again` : "The worker reads no lessons now"}`;
}
