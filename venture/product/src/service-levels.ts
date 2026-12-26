// Why: what we promise about the jobs customers care about, counted from the rows our work leaves behind. docs/service-levels.md
import type { Query } from "./db.ts";

type Count = { good: number; all: number };
export type Level = "our_part" | "messages" | "whole";
export type Tally = { counted: boolean } & Record<Level, Count>;
export const LEVELS: Record<Level, { promise: string; target: number }> = {
  our_part: { promise: "Our own part of a close takes under 15 minutes in all, without the time it waits for people", target: 0.99 },
  messages: { promise: "A question, a reminder or an approval goes out within 15 minutes", target: 0.99 },
  whole: { promise: "A close that ended didn't end because of a fault of ours", target: 0.99 },
};

/** One shop's rows. The status records of the case file say when a month was in whose hands. */
export async function countShop(q: Query, days: number): Promise<Tally> {
  const since = `now() - ${Math.trunc(days)} * interval '1 day'`;
  const count = async (sql: string): Promise<Count> => {
    const [r] = await q<{ good: string; all: string }>(sql);
    return { good: Number(r!.good), all: Number(r!.all) };
  };
  const [c] = await q<{ counted: boolean }>("SELECT counted FROM companies");
  return {
    counted: c!.counted,
    our_part: await count(`WITH s AS (
        SELECT split_part(record_key, ':', 1) AS job, split_part(body, ':', 1) AS status, recorded_at AS from_at, lead(recorded_at) OVER (PARTITION BY split_part(record_key, ':', 1) ORDER BY record_id) AS to_at,
          (SELECT max(answered_at) FROM questions x WHERE x.conversation_id = 'process:' || split_part(r.record_key, ':', 1)) AS answered
        FROM case_records r WHERE topic = 'status'),
      ours AS (SELECT job, sum(CASE WHEN status IN ('matching', 'posting') THEN to_at - from_at WHEN status = 'waiting_owner' AND answered < to_at THEN to_at - greatest(answered, from_at) ELSE interval '0' END) AS took
        FROM s WHERE to_at IS NOT NULL GROUP BY job)
      SELECT count(*) FILTER (WHERE took < interval '15 minutes') AS good, count(*) AS all FROM ours JOIN usage u ON u.job = ours.job AND u.part = 'process' WHERE u.at > ${since}`),
    messages: await count(`SELECT count(*) FILTER (WHERE sent_at - created_at < interval '15 minutes') AS good, count(*) AS all FROM outbox
      WHERE kind IN ('question', 'reminder', 'approval') AND nudged_at IS NULL AND created_at > ${since} AND (sent_at IS NOT NULL OR created_at < now() - interval '15 minutes')`),
    whole: await count(`SELECT count(*) FILTER (WHERE j.status <> 'failed') AS good, count(*) AS all FROM jobs j JOIN usage u ON u.job = j.job_id AND u.part = 'process' WHERE u.at > ${since}`),
  };
}

export function inWords(shops: Tally[], days: number): string {
  const rows = Object.entries(LEVELS).map(([level, { promise, target }]) => {
    const sum = shops.reduce((n, s) => ({ good: n.good + s[level as Level].good, all: n.all + s[level as Level].all }), { good: 0, all: 0 });
    // With few jobs a share says little, so the numbers are always there too.
    const kept = !sum.all ? "nothing to count" : sum.good / sum.all >= target ? "kept" : "**not kept**";
    return `| ${promise} | ${target * 100}% | ${sum.good} of ${sum.all} | ${kept} |`;
  });
  return `# Service levels, the last ${days} days, ${shops.length} ${shops.length === 1 ? "shop" : "shops"}\n\n| Promise | Target | Counted | |\n| --- | --- | --- | --- |\n${rows.join("\n")}`;
}
