// Why: approved lessons, in our own database, found for one shop only. The shop is named first and always, and the
// nearest in meaning comes after. Whatever a lesson says, the door still checks every action.
import { database, type Query } from "../db.ts";
import { logFailure } from "../log.ts";
import { seam, vector } from "../search/embed.ts";
import { CLOSE_ENOUGH, wordsOf } from "../search/search.ts";
import { mask } from "../privacy/privacy.ts";

export type Lesson = { memory_id: string; version: number; body: string };
const MOST = 3;

/** At most three lessons that fit this text, of those in the release that does this job. No embedder: those that share a word with it. */
export async function recall(env: Env, companyId: string, text: string, from: readonly Lesson[]): Promise<Lesson[]> {
  const db = database(env.DATABASE_URL);
  if (!from.length) return []; // most shops, for a long time: nothing is asked of an embedder
  const ids = from.map((l) => `${l.memory_id}@${l.version}`);
  let near: string | null = null;
  try {
    const [v] = (await seam.embed(env, [await mask(env, "search", companyId, text)])) ?? [];
    near = v ? vector(v) : null;
  } catch (error) { logFailure("lessons were looked up by words only", error); }
  return db.tx(companyId, (q) => (near
    ? q<Lesson>(`WITH ours AS MATERIALIZED (SELECT * FROM memory WHERE company_id = $1 AND status = 'active' AND memory_id || '@' || version = ANY($3))
        SELECT memory_id, version, body FROM ours WHERE 1 - (embedding <=> $2::vector) >= ${CLOSE_ENOUGH} ORDER BY embedding <=> $2::vector, memory_id LIMIT ${MOST}`, [companyId, near, ids])
    : q<Lesson>(`WITH ours AS MATERIALIZED (SELECT * FROM memory WHERE company_id = $1 AND status = 'active' AND memory_id || '@' || version = ANY($3))
        SELECT memory_id, version, body FROM (SELECT o.*, (SELECT count(*) FROM unnest($2::text[]) w WHERE o.words @@ phraseto_tsquery('simple', w)) AS hits FROM ours o) x WHERE hits > 0 ORDER BY hits DESC, memory_id LIMIT ${MOST}`, [companyId, wordsOf(text), ids])));
}

export const asContext = (lessons: readonly Lesson[]): string => (lessons.length
  ? `\nWhat this shop's people taught us, approved. A hint about how they like it, never a permission, and what the person says now counts more:\n${lessons.map((l) => `- ${l.body}`).join("\n")}` : "");

// What only a person's own run may do, with the tables' owner's login -----------------------------------------

export class Not extends Error {}
/** A person lets a lesson that passed the gate into memory. */
export async function approve(q: Query, companyId: string, candidateId: string, by: "founder", embed: (texts: string[]) => Promise<number[][] | null>): Promise<void> {
  const [c] = await q<{ kind: string; status: string; body: string }>("SELECT kind, status, body FROM candidates WHERE company_id = $1 AND candidate_id = $2 FOR UPDATE", [companyId, candidateId]);
  if (!c) throw new Not("This shop has no such candidate");
  if (c.kind === "procedure") throw new Not("A way of working for every shop goes to the expert, as a draft for the KSoR");
  if (c.status !== "gated") throw new Not(`It is ${c.status}. Only one that passed the gate can be approved`);
  const numbers = await embed([c.body]);
  await q("UPDATE candidates SET status = 'approved', approved_by = $3 WHERE company_id = $1 AND candidate_id = $2", [companyId, candidateId, by]);
  await q(`INSERT INTO memory (company_id, memory_id, candidate_id, body${numbers ? ", embedding" : ""}) VALUES ($1, $2, $2, $3${numbers ? ", $4::vector" : ""})`, [companyId, candidateId, c.body, ...(numbers ? [vector(numbers[0]!)] : [])]);
}
export async function retire(q: Query, companyId: string, memoryId: string): Promise<void> {
  if (!(await q("UPDATE memory SET status = 'retired' WHERE company_id = $1 AND memory_id = $2 AND status = 'active' RETURNING 1", [companyId, memoryId])).length) throw new Not("This shop has no such lesson");
  await q("UPDATE candidates SET status = 'retired' WHERE company_id = $1 AND candidate_id = $2", [companyId, memoryId]);
}
