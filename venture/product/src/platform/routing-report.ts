// Why: what each activity costs with each model, for work a person accepted. It is how we decide to move an activity to
// another model, on numbers and not on a feeling. It reads one shop at a time, as the weekly report does.
import type { Db } from "../db.ts";

export type Line = { activity: string; model: string; calls: number; costUsd: number; unpriced: number; fallbacks: number; jobs: number; accepted: number; corrected: number };
type Row = { activity: string; model: string; calls: number; cost: number; unpriced: number; fallbacks: number; outcome: "accepted" | "corrected" | null };

const ROWS = `
  WITH decided AS (SELECT correlation_id, CASE WHEN bool_or(outcome = 'corrected') THEN 'corrected' ELSE 'accepted' END AS outcome FROM usage WHERE outcome IS NOT NULL AND at < $2 GROUP BY 1)
  SELECT COALESCE(activity, 'unknown') AS activity, model, count(*)::int AS calls, COALESCE(sum(cost_usd), 0)::float8 AS cost,
    (count(*) FILTER (WHERE cost_usd IS NULL))::int AS unpriced, (count(*) FILTER (WHERE fallback_reason IS NOT NULL))::int AS fallbacks, max(d.outcome) AS outcome
  FROM usage u LEFT JOIN decided d USING (correlation_id) WHERE part = 'model' AND at >= $1 AND at < $2 GROUP BY 1, 2, correlation_id`;

export async function routing(db: Db, from: Date, until: Date, counted: boolean): Promise<Line[]> {
  const ids = await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY company_id"));
  const lines = new Map<string, Line>();
  for (const { company_id: id } of ids) {
    const rows = await db.tx(id, async (q) => ((await q<{ counted: boolean }>("SELECT counted FROM companies"))[0]?.counted === counted ? q<Row>(ROWS, [from, until]) : []));
    for (const r of rows) {
      const key = `${r.activity} ${r.model}`;
      const l = lines.get(key) ?? { activity: r.activity, model: r.model, calls: 0, costUsd: 0, unpriced: 0, fallbacks: 0, jobs: 0, accepted: 0, corrected: 0 };
      lines.set(key, { ...l, calls: l.calls + r.calls, costUsd: l.costUsd + r.cost, unpriced: l.unpriced + r.unpriced, fallbacks: l.fallbacks + r.fallbacks, jobs: l.jobs + 1, accepted: l.accepted + Number(r.outcome === "accepted"), corrected: l.corrected + Number(r.outcome === "corrected") });
    }
  }
  return [...lines.values()].sort((a, b) => b.costUsd - a.costUsd);
}

/** The cost of an accepted job carries that of the ones that weren't: they were paid for too. */
export const inTable = (lines: Line[], title: string): string => [`# ${title}`, "",
  "| Activity | Model | Calls | Cost | Fell back | Jobs | Accepted, of those decided | Cost for each accepted job |", "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...lines.map((l) => `| ${l.activity} | ${l.model} | ${l.calls} | $${l.costUsd.toFixed(4)}${l.unpriced ? `, and ${l.unpriced} calls without a price` : ""} | ${l.fallbacks} | ${l.jobs} | ${l.accepted} of ${l.accepted + l.corrected} | ${l.accepted ? `$${(l.costUsd / l.accepted).toFixed(4)}` : "none accepted"} |`),
  "", "Jobs nobody has decided on cost money and count as not accepted, so the last column is on the high side. A model with few decided jobs says little: look for thirty before you move an activity.", ""].join("\n");
