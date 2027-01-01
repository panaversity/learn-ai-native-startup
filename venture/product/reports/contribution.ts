// Why: whether a shop earns us money, from what was written down as it happened, and not from what we hope.
// Contribution I: what a shop pays, less the direct cost of its jobs. Contribution II: that, less the workers and the platform.
import type { Db, Query } from "../src/db.ts";

export type Rate = { value: number; label: "guessed" | "billed" | "agreed"; note?: string };
export type Rates = { reviewerPerHour: Rate; runtimePerMonth: Rate; privacyFilterPerMonth: Rate; workersPerMonth: Record<string, Rate>; platformPerMonth: Rate };
/** One job's worth of rows, or one charge. `worker` is null when a person or their own app did it. */
export type Used = { worker: string | null; revenue: number; disputed: number; model: number; unpriced: number; steps: number; modelCalls: number; reviewMinutes: number; reviewsWithoutMinutes: number; signedMonths: number };
export type ShopMonth = { counted: boolean; used: Used[] };
export type Line = { revenue: number; model: number; runtime: number; privacyFilter: number; review: number; contribution1: number };
export type Statement = {
  month: string; shops: Line[]; workers: Record<string, Line & { workerCost: number; contribution2: number }>;
  total: Line & { workers: number; platform: number; contribution2: number };
  signedMonths: number; disputed: number; unpriced: number; reviewsWithoutMinutes: number;
};

/** The costs are in dollars and the bills in rupees. The State Bank's rate of 22 December 2026: venture/docs/first-price.md */
export const PKR_PER_USD = 276.15;
/** What these reports used before there was a price. In dollars, until step 49 is done again with the real one. */
export const OLD_PRICE_USD = 150;

export const NOBODY = "people and their own apps";
const COSTS = ["model", "runtime", "privacyFilter", "review"] as const;
const none = (): Line => ({ revenue: 0, model: 0, runtime: 0, privacyFilter: 0, review: 0, contribution1: 0 });
const add = (a: Line, b: Line): Line => Object.fromEntries((Object.keys(a) as (keyof Line)[]).map((k) => [k, a[k] + b[k]])) as Line;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export function statement(month: string, shops: ShopMonth[], rates: Rates): Statement {
  const all = shops.flatMap((s) => s.used);
  const [steps, calls] = [sum(all.map((u) => u.steps)), sum(all.map((u) => u.modelCalls))];
  // The bills for these two are for everyone together. Each shop bears its share of what caused them.
  const lineOf = (u: Used): Line => {
    const direct = {
      model: u.model, runtime: steps ? (rates.runtimePerMonth.value * u.steps) / steps : 0,
      privacyFilter: calls ? (rates.privacyFilterPerMonth.value * u.modelCalls) / calls : 0, review: (u.reviewMinutes / 60) * rates.reviewerPerHour.value,
    };
    return { revenue: u.revenue, ...direct, contribution1: u.revenue - sum(Object.values(direct)) };
  };
  const byWorker: Record<string, Line> = {};
  for (const u of all) byWorker[u.worker ?? NOBODY] = add(byWorker[u.worker ?? NOBODY] ?? none(), lineOf(u));
  for (const w of Object.keys(rates.workersPerMonth)) byWorker[w] ??= none(); // kept in order, though nobody used it
  const total = all.map(lineOf).reduce(add, none());
  // Nobody used it: the bill comes all the same.
  if (!steps) { total.runtime += rates.runtimePerMonth.value; total.contribution1 -= rates.runtimePerMonth.value; }
  if (!calls) { total.privacyFilter += rates.privacyFilterPerMonth.value; total.contribution1 -= rates.privacyFilterPerMonth.value; }
  const workers = sum(Object.values(rates.workersPerMonth).map((r) => r.value));
  return {
    month, shops: shops.map((s) => s.used.map(lineOf).reduce(add, none())).sort((a, b) => b.contribution1 - a.contribution1),
    workers: Object.fromEntries(Object.entries(byWorker).map(([name, line]) => { const workerCost = rates.workersPerMonth[name]?.value ?? 0; return [name, { ...line, workerCost, contribution2: line.contribution1 - workerCost }]; })),
    total: { ...total, workers, platform: rates.platformPerMonth.value, contribution2: total.contribution1 - workers - rates.platformPerMonth.value },
    signedMonths: sum(all.map((u) => u.signedMonths)), disputed: sum(all.map((u) => u.disputed)), unpriced: sum(all.map((u) => u.unpriced)), reviewsWithoutMinutes: sum(all.map((u) => u.reviewsWithoutMinutes)),
  };
}

// Reading ------------------------------------------------------------------------

/** A decision or an app's call names no worker of its own, so it goes with the worker of its job. */
const USED = `
  WITH who AS (SELECT DISTINCT ON (correlation_id) correlation_id, worker FROM usage WHERE worker IS NOT NULL ORDER BY correlation_id, at DESC),
  lines AS (
    SELECT COALESCE(u.worker, w.worker) AS worker, 0::float8 AS revenue, 0::float8 AS disputed, COALESCE(cost_usd, 0)::float8 AS model, (cost_usd IS NULL)::int AS unpriced, 1 AS steps,
      (part = 'model')::int AS calls, COALESCE(review_minutes, 0) AS minutes, (part = 'review' AND work IN ('close_month', 'close') AND review_minutes IS NULL)::int AS no_minutes, 0 AS signed
    FROM usage u LEFT JOIN who w USING (correlation_id) WHERE at >= $1 AND at < $2
    UNION ALL
    SELECT w.worker, (CASE WHEN dispute_outcome = 'upheld' THEN 0 ELSE amount END / CASE currency WHEN 'PKR' THEN $3::numeric ELSE 1 END)::float8, (CASE WHEN disputed_at IS NOT NULL AND dispute_outcome IS NULL THEN amount ELSE 0 END / CASE currency WHEN 'PKR' THEN $3::numeric ELSE 1 END)::float8, 0, 0, 0, 0, 0, 0, (band <> 'half')::int
    FROM charges c LEFT JOIN who w USING (correlation_id) WHERE accepted_at >= $1 AND accepted_at < $2)
  SELECT worker, sum(revenue)::float8 AS revenue, sum(disputed)::float8 AS disputed, sum(model)::float8 AS model, sum(unpriced)::int AS unpriced, sum(steps)::int AS steps, sum(calls)::int AS "modelCalls",
    sum(minutes)::int AS "reviewMinutes", sum(no_minutes)::int AS "reviewsWithoutMinutes", sum(signed)::int AS "signedMonths" FROM lines GROUP BY worker ORDER BY worker`;

export const monthOf = (month: string): [Date, Date] => {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!m) throw new Error("Give the month as 2026-11");
  return [new Date(Date.UTC(+m[1]!, +m[2]! - 1, 1)), new Date(Date.UTC(+m[1]!, +m[2]!, 1))];
};
const readMonth = async (q: Query, [from, until]: [Date, Date]): Promise<ShopMonth | null> => {
  const [c] = await q<{ counted: boolean }>("SELECT counted FROM companies WHERE opened_at < $1", [until]);
  return c ? { counted: c.counted, used: await q<Used>(USED, [from, until, PKR_PER_USD]) } : null;
};
/** One shop at a time, through the same walls as the product. No ID and no name comes out. */
export async function readMonths(db: Db, month: string): Promise<ShopMonth[]> {
  const ids = await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY company_id"));
  const months: ShopMonth[] = [];
  for (const { company_id } of ids) {
    const m = await db.tx(company_id, (q) => readMonth(q, monthOf(month)));
    if (m) months.push(m);
  }
  return months;
}

// The bills ------------------------------------------------------------------------

export type Bills = { model?: number; runtime?: number; privacyFilter?: number; platform?: number };
export type Difference = { line: string; ours: number; billed: number; share: number; explain: boolean };
/** A difference of more than five percent of the bill has to be explained by a person. */
export function reconcile(s: Statement, bills: Bills): Difference[] {
  return (Object.entries(bills) as [keyof Bills, number][]).map(([line, billed]) => {
    const ours = s.total[line];
    const share = billed ? Math.abs(ours - billed) / billed : ours ? 1 : 0;
    return { line, ours, billed, share, explain: share > 0.05 };
  });
}

// In words ------------------------------------------------------------------------

const money = (n: number) => (n < 0 ? "-" : "") + (n !== 0 && Math.abs(n) < 0.1 ? Math.abs(n).toFixed(4) : Math.abs(n).toFixed(2));
const NAMES: Record<string, string> = { model: "Model calls", runtime: "Runtime", privacyFilter: "Privacy filter's container", review: "Review time" };
export const biggest = (t: Line) => COSTS.reduce((a, b) => (t[b] > t[a] ? b : a));

export function inWords(s: Statement, rates: Rates): string {
  const guessed = (r: Rate) => (r.label === "guessed" ? ", rate guessed" : "");
  const labels: Record<string, string> = { model: "from usage rows", runtime: `shared out by steps${guessed(rates.runtimePerMonth)}`, privacyFilter: `shared out by model calls${guessed(rates.privacyFilterPerMonth)}`, review: `minutes from usage rows${guessed(rates.reviewerPerHour)}` };
  const t = s.total;
  const row = (cells: (string | number)[]) => `| ${cells.map((c) => (typeof c === "number" ? money(c) : c)).join(" | ")} |`;
  return [
    `# Contribution, ${s.month}`, "",
    `${s.shops.length} shops, ${s.signedMonths} months charged. US dollars.`, "",
    "| | Amount | How we know |", "| --- | --- | --- |",
    row(["Revenue", t.revenue, "months signed and not given back"]),
    ...COSTS.map((c) => row([NAMES[c]!, -t[c], labels[c]!])),
    row(["**Contribution I**", t.contribution1, ""]),
    row(["Workers", -t.workers, "rates.json"]), row(["Platform", -t.platform, `rates.json${guessed(rates.platformPerMonth)}`]),
    row(["**Contribution II**", t.contribution2, ""]), "",
    `Biggest direct cost: **${NAMES[biggest(t)]}**.`, "",
    "## By shop, best first", "", "| Shop | Revenue | Model | Runtime | Filter | Review | Contribution I |", "| --- | --- | --- | --- | --- | --- | --- |",
    ...s.shops.map((l, i) => row([String(i + 1), l.revenue, l.model, l.runtime, l.privacyFilter, l.review, l.contribution1])), "",
    "## By worker", "", "| Worker | Revenue | Direct costs | Contribution I | Its upkeep | Contribution II |", "| --- | --- | --- | --- | --- | --- |",
    ...Object.entries(s.workers).map(([name, l]) => row([name, l.revenue, sum(COSTS.map((c) => l[c])), l.contribution1, l.workerCost, l.contribution2])),
    ...(s.disputed ? ["", `Still disputed, and counted as revenue: ${money(s.disputed)}.`] : []),
    ...(s.unpriced ? ["", `**Too low:** ${s.unpriced} model calls have no price, so the real cost is higher.`] : []),
    ...(s.reviewsWithoutMinutes ? ["", `**Too low:** ${s.reviewsWithoutMinutes} months were checked and nobody wrote down the minutes.`] : []),
  ].join("\n");
}
