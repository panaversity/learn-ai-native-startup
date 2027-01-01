// Why: what each job used and whether a person accepted it, written once as it happens. The weekly report, and later
// the price, rest on these rows and not on anyone's memory.
import type { Query } from "./db.ts";

export type Usage = {
  /** Fixed before the first try, so that writing it again changes nothing. */
  key: string;
  correlationId: string;
  job: string;
  part: "model" | "process" | "review" | "call";
  work: string;
  /** Which worker it was, and for a model call what it was for, what data it saw and why another model answered. */
  by?: { worker: string; workerVersion: number; activity?: string; data?: string; fallback?: string | null };
  tokens?: { model: string; input: number; cacheRead: number; cacheWrite: number; output: number; costUsd: number | null };
  review?: { outcome: "accepted" | "corrected"; minutes: number | null };
};

/** Call it in the transaction that did the work, where there is one. */
export async function insertUsage(q: Query, companyId: string, u: Usage): Promise<void> {
  const t = u.tokens;
  await q(
    `INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work, model, input_tokens, cache_read_tokens, cache_write_tokens, output_tokens, cost_usd, review_minutes, outcome, worker, worker_version, activity, data_classes, fallback_reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19) ON CONFLICT DO NOTHING`,
    [companyId, u.key, u.correlationId, u.job, u.part, u.work, t?.model ?? null, t?.input ?? 0, t?.cacheRead ?? 0, t?.cacheWrite ?? 0, t?.output ?? 0, t ? t.costUsd : 0, u.review?.minutes ?? null, u.review?.outcome ?? null,
      u.by?.worker ?? null, u.by?.workerVersion ?? null, u.by?.activity ?? null, u.by?.data ?? null, u.by?.fallback ?? null]);
}

/** What a person typed as minutes, or null. A slip never stops their decision. */
export function minutesFrom(typed: unknown): number | null {
  const n = typeof typed === "string" && typed.trim() ? Number(typed) : typed;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 600 ? n : null;
}
