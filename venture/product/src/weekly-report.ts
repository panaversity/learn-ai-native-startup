// Why: the week's numbers, counted as `venture/docs/metrics.md` defines them and not as we would like them.
// It reads one shop at a time through the same walls as the product, so no login can read every shop at once.
import type { Db, Query } from "./db.ts";

const DAY = 86_400_000;
export type Shop = {
  companyId: string; counted: boolean; openedAt: Date;
  /** When the accountant signed each month that then closed, the first first. */
  signed: Date[];
  /** When a person at the shop did something. */
  actions: Date[];
  jobs: Job[];
};
/** `started` is its first row. `outcome` is null while no person has decided on it. */
export type Job = { started: Date; costUsd: number | null; closes: boolean; outcome: "accepted" | "corrected" | null; decidedAt: Date | null; minutes: number | null };

const SIGNED = `
  SELECT min(a.at) AS at FROM audit a JOIN proposals p USING (company_id, proposal_id)
  WHERE p.operation = 'close_month' AND p.status = 'COMMITTED' AND a.kind = 'transition' AND a.outcome = 'APPROVED' AND a.at < $1
  GROUP BY p.period ORDER BY 1`;
const ACTIONS = `
  SELECT created_at AS at FROM assignments WHERE created_at < $1
  UNION ALL SELECT answered_at FROM questions WHERE answered_at < $1
  UNION ALL SELECT started_at FROM jobs WHERE by_person AND started_at < $1
  UNION ALL SELECT at FROM audit WHERE kind = 'transition' AND outcome IN ('APPROVED', 'REJECTED') AND via <> 'agent' AND at < $1`;
// A job is everything under one correlation ID. If any decision in it was a correction, the job was corrected.
// Bringing records in is the shop's own work, so it is no job of ours and can't make us look good.
const JOBS = `
  SELECT min(at) AS started, bool_or(cost_usd IS NULL) AS unpriced, sum(cost_usd)::float8 AS cost,
    bool_or(work IN ('close', 'close_month', 'start_close')) AS closes,
    CASE WHEN bool_or(outcome = 'corrected') THEN 'corrected' WHEN bool_or(outcome = 'accepted') THEN 'accepted' END AS outcome,
    max(at) FILTER (WHERE part = 'review') AS decided_at, sum(review_minutes)::int AS minutes
  FROM usage WHERE at < $1 AND work <> 'import_records' GROUP BY correlation_id ORDER BY 1`;

async function readShop(q: Query, until: Date): Promise<Omit<Shop, "companyId"> | null> {
  const [c] = await q<{ counted: boolean; opened_at: Date }>("SELECT counted, opened_at FROM companies");
  if (!c || c.opened_at >= until) return null;
  const times = async (sql: string) => (await q<{ at: Date }>(sql, [until])).map((r) => r.at);
  const jobs = await q<{ started: Date; unpriced: boolean; cost: number; closes: boolean; outcome: Job["outcome"]; decided_at: Date | null; minutes: number | null }>(JOBS, [until]);
  return {
    counted: c.counted, openedAt: c.opened_at, signed: await times(SIGNED), actions: await times(ACTIONS),
    jobs: jobs.map((j) => ({ started: j.started, costUsd: j.unpriced ? null : j.cost, closes: j.closes, outcome: j.outcome, decidedAt: j.decided_at, minutes: j.minutes })),
  };
}

/** Every shop, as it stood at that moment. */
export async function readShops(db: Db, until: Date): Promise<Shop[]> {
  const ids = await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY company_id"));
  const shops: Shop[] = [];
  for (const { company_id: companyId } of ids) {
    const shop = await db.tx(companyId, (q) => readShop(q, until));
    if (shop) shops.push({ companyId, ...shop });
  }
  return shops;
}

/** Monday 00:00 UTC of the week that holds this moment. */
export const weekOf = (at: Date) => {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  return new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY);
};

type Share = { yes: number; of: number };
export type Cohort = { week: string; shops: number; activated: Share; day7: Share; day30: Share; day60: Share };
const share = (all: Shop[], over: (s: Shop) => boolean, yes: (s: Shop) => boolean): Share => {
  const due = all.filter(over); // a window that isn't over has neither failed nor passed
  return { yes: due.filter(yes).length, of: due.length };
};

function cohort(week: string, shops: Shop[], until: Date): Cohort {
  const age = (s: Shop) => until.getTime() - s.openedAt.getTime();
  const activated = (s: Shop) => !!s.signed[0] && s.signed[0].getTime() - s.openedAt.getTime() <= 21 * DAY;
  // The nth month, within so many days of the first. A shop that was never activated is lost.
  const again = (n: number, days: number) => (s: Shop) => activated(s) && !!s.signed[n - 1] && s.signed[n - 1]!.getTime() - s.signed[0]!.getTime() <= days * DAY;
  const acted = (s: Shop) => s.actions.some((a) => { const d = (a.getTime() - s.openedAt.getTime()) / DAY; return d >= 7 && d < 14; });
  const older = (days: number) => (s: Shop) => age(s) >= days * DAY;
  return { week, shops: shops.length, activated: share(shops, older(21), activated), day7: share(shops, older(14), acted), day30: share(shops, older(21 + 45), again(2, 45)), day60: share(shops, older(21 + 75), again(3, 75)) };
}

const middle = (all: number[]) => all.sort((a, b) => a - b)[Math.floor((all.length - 1) / 2)] ?? null;

export function report(shops: Shop[], from: Date) {
  const until = new Date(from.getTime() + 7 * DAY);
  const inWeek = (at: Date | null) => !!at && at >= from && at < until;
  const jobs = shops.flatMap((s) => s.jobs);
  const started = jobs.filter((j) => inWeek(j.started));
  const priced = started.flatMap((j) => (j.costUsd === null ? [] : [j.costUsd]));
  const decided = jobs.filter((j) => inWeek(j.decidedAt)); // counted in the week a person decided
  const ever = jobs.filter((j) => j.outcome);
  const months = decided.filter((j) => j.closes);
  const month = new Date(until.getTime() - DAY).toISOString().slice(0, 7);
  const inMonth = (s: Shop) => s.jobs.filter((j) => j.started.toISOString().startsWith(month)).reduce((sum, j) => sum + (j.costUsd ?? 0), 0);
  const weeks = new Map<string, Shop[]>();
  for (const s of shops) {
    const week = weekOf(s.openedAt).toISOString().slice(0, 10);
    weeks.set(week, [...(weeks.get(week) ?? []), s]);
  }
  return {
    from: from.toISOString().slice(0, 10), until: new Date(until.getTime() - DAY).toISOString().slice(0, 10),
    shops: shops.length, active: shops.filter((s) => s.actions.some(inWeek)).length,
    jobs: started.length, closes: started.filter((j) => j.closes).length,
    costUsd: priced.reduce((a, b) => a + b, 0), costPerJob: priced.length ? priced.reduce((a, b) => a + b, 0) / priced.length : null, unpriced: started.length - priced.length,
    month, dearestShop: shops.length ? Math.max(...shops.map(inMonth)) : null,
    accepted: decided.filter((j) => j.outcome === "accepted").length, decided: decided.length, acceptedEver: ever.filter((j) => j.outcome === "accepted").length, decidedEver: ever.length, notDecided: started.filter((j) => !j.outcome).length,
    minutes: middle(months.flatMap((j) => (j.minutes === null ? [] : [j.minutes]))), minutesGiven: months.filter((j) => j.minutes !== null).length, monthsDecided: months.length,
    cohorts: [...weeks].sort(([a], [b]) => (a < b ? -1 : 1)).map(([week, of]) => cohort(week, of, until)),
  };
}

const of = ({ yes, of }: Share) => (of ? `${yes} of ${of}` : "too early");
const usd = (n: number | null) => (n === null ? "none" : `$${n.toFixed(4)}`);

/** Small numbers are written as "3 of 5", never as a percentage. */
export function inWords(r: ReturnType<typeof report>, madeUp: number | null, title = "Weekly report"): string {
  return [
    `# ${title}: ${r.from} to ${r.until} (UTC)`, "",
    `| This week | |`, `| --- | --- |`,
    `| Active shops: a person there did something | ${r.active} of ${r.shops} |`,
    `| Jobs started | ${r.jobs}, of which ${r.closes} closes of a month |`,
    `| Model cost | ${usd(r.costUsd)} in all, ${usd(r.costPerJob)} per job${r.unpriced ? `. ${r.unpriced} jobs left out: we have no price for their model` : ""} |`,
    `| Model cost of ${r.month} so far, for the shop where it was highest | ${usd(r.dearestShop)} |`,
    `| **Verified autonomy rate**: accepted without a correction, of the jobs a person decided on | **${r.accepted} of ${r.decided}**, and ${r.acceptedEver} of ${r.decidedEver} since the start |`,
    `| Jobs started that nobody has decided on. They aren't counted as accepted | ${r.notDecided} |`,
    `| Minutes the accountant spent on a month, the middle one | ${r.minutes ?? "nobody said"}, told for ${r.minutesGiven} of ${r.monthsDecided} |`, "",
    `| Shops that opened in the week of | Shops | Activated | Day 7 | Day 30 | Day 60 |`, `| --- | --- | --- | --- | --- | --- |`,
    ...r.cohorts.map((c) => `| ${c.week} | ${c.shops} | ${of(c.activated)} | ${of(c.day7)} | ${of(c.day30)} | ${of(c.day60)} |`), "",
    `"Too early" means the window isn't over for any shop. The definitions are in \`venture/docs/metrics.md\`. Revenue and referral are kept by hand until step 37.`,
    ...(madeUp === null ? [] : [`Not counted above: ${madeUp} ${madeUp === 1 ? "shop that is" : "shops that are"} made up, our own or a friend's.`, ""]),
  ].join("\n");
}
