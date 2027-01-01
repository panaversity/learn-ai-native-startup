// Why: the few numbers that matter, every Monday, without anybody asking for them. One page. The limits in it are
// written in docs/metrics.md and docs/unit-economics.md of the venture, and not made up on the day.
import { type Rates, readMonths, type ShopMonth, type Statement, statement } from "../reports/contribution.ts";
import guessedRates from "../reports/rates.json";
import { standingOf } from "./billing/plans.ts";
import { type Db, database, type Query } from "./db.ts";
import { mail } from "./email.ts";
import { readShops, report, type Shop, weekOf } from "./weekly-report.ts";

const DAY = 86_400_000;
type Week = ReturnType<typeof report>;
export type Facts = { now: Week; before: Week; month: Statement; opened: number; signedOnce: number; paying: number; late: number; notCounted: number };

/** Everything we compare from week to week. `null` means that there was nothing to measure, which isn't zero. */
const measures = (w: Week): [string, number | null, string][] => [
  ["Shops where a person did something", w.active, `${w.active} of ${w.shops}`],
  ["Jobs started", w.jobs, String(w.jobs)],
  ["Closes started", w.closes, String(w.closes)],
  ["Accepted without a correction", w.decided ? w.accepted / w.decided : null, `${w.accepted} of ${w.decided}`],
  ["Accountant's minutes for a month, the middle one", w.minutes, w.minutes === null ? "nobody said" : String(w.minutes)],
  ["Model cost, all jobs", w.costUsd, `$${w.costUsd.toFixed(2)}`],
];

/** The one that changed most, as a share of the larger of the two. */
export function movedMost(now: Week, before: Week): string | null {
  const was = measures(before);
  let most: { by: number; text: string } | null = null;
  measures(now).forEach(([name, a, says], i) => {
    const [, b, said] = was[i]!;
    if (a === null || b === null || a === b) return;
    const by = Math.abs(a - b) / Math.max(a, b);
    if (!most || by > most.by) most = { by, text: `${name}: ${said} the week before, ${says} now` };
  });
  return (most as { text: string } | null)?.text ?? null;
}

export function overTheLimit({ now, month: { total, disputed, unpriced }, late }: Facts): string[] {
  const usd = (n: number) => `$${n.toFixed(2)}`;
  const over: string[] = [];
  if (now.decided >= 4 && now.accepted / now.decided < 0.5) over.push(`Only ${now.accepted} of ${now.decided} jobs were accepted as they were. Below half: find out why before adding a shop`);
  if (now.minutes !== null && now.minutes > 60) over.push(`A month took the accountant ${now.minutes} minutes, and our price is built on 60`);
  if (now.dearestShop !== null && now.dearestShop > 2) over.push(`One shop's model calls cost ${usd(now.dearestShop)} this month, and the limit is $2.00`);
  if (total.revenue > 0 && total.contribution1 < total.revenue / 2) over.push(`Contribution I was ${usd(total.contribution1)} of ${usd(total.revenue)}: less than half`);
  if (disputed > 0) over.push(`${usd(disputed)} is disputed and waits for a person's answer`);
  if (late > 0) over.push(`A bill is late, or the last payment failed, for ${late} ${late === 1 ? "shop" : "shops"}`);
  if (unpriced > 0) over.push(`${unpriced} model calls have no price, so the costs here are too low`);
  return over;
}

export function brief(f: Facts): string {
  const { now, before, month } = f;
  const over = overTheLimit(f);
  const others = f.notCounted ? `\n\nNot in it: ${f.notCounted} made-up, own or friends' ${f.notCounted === 1 ? "shop" : "shops"}.` : "";
  const title = `CloseBook, ${now.from} to ${now.until}`;
  if (!now.shops) return `${title}\n\nNo shop that counts has opened yet, so there is nothing to measure.${others}`;
  return `${title}

LOOK AT THIS
${over.length ? over.map((o) => `- ${o}`).join("\n") : "- Nothing is over a limit"}

MOVED MOST
- ${movedMost(now, before) ?? "Nothing we can compare"}

THE WEEK (the week before)
${measures(now).map(([name, , says], i) => `- ${name}: ${says} (${measures(before)[i]![2]})`).join("\n")}
- Started, and nobody has decided on it: ${now.notDecided}

HOW FAR SHOPS CAME
- Opened: ${f.opened}
- Signed a first month: ${f.signedOnce} of ${f.opened}
- Pay now: ${f.paying} of ${f.opened}
- Before they opened: npm run outreach -- funnel

MONEY, ${month.month}
- Revenue: $${month.total.revenue.toFixed(2)}, ${month.signedMonths} months
- Contribution I: $${month.total.contribution1.toFixed(2)}, contribution II: $${month.total.contribution2.toFixed(2)}
- Some costs are still guesses: reports/rates.json

With so few shops these numbers can show that something broke, and never that something works.${others}`;
}

/** Each shop behind its own wall, one after the other. Only sums come out. */
export async function readFacts(db: Db, monday: Date, rates = guessedRates as unknown as Rates): Promise<Facts> {
  const until = new Date(monday.getTime() + 7 * DAY);
  const month = new Date(Date.UTC(until.getUTCFullYear(), until.getUTCMonth() - 1, 1)).toISOString().slice(0, 7); // the last whole one
  const all = await readShops(db, until);
  const shops = all.filter((s) => s.counted);
  // By transfer, a shop pays once money has come, and not when it agreed.
  const plan = async (q: Query) => {
    const s = await standingOf(q, until.getTime());
    if (s.payBy !== "transfer") return s.status;
    if (s.status === "due" && !s.mayStart) return "past_due";
    return s.status !== "ended" && (await q("SELECT 1 FROM charges WHERE paid_at IS NOT NULL LIMIT 1")).length ? "active" : "agreed";
  };
  const plans: string[] = [];
  for (const s of shops) plans.push(await db.tx(s.companyId, plan));
  const months: ShopMonth[] = (await readMonths(db, month)).filter((m) => m.counted);
  const signed = (s: Shop) => s.signed.length > 0;
  const lastWeek = new Date(monday.getTime() - 7 * DAY);
  return {
    now: report(shops, monday), before: report(shops.filter((s) => s.openedAt < monday), lastWeek), month: statement(month, months, rates),
    opened: shops.length, signedOnce: shops.filter(signed).length, paying: plans.filter((p) => p === "active").length, late: plans.filter((p) => p === "past_due").length, notCounted: all.length - shops.length,
  };
}

/** The last week that is over. Asked every day, so that a Monday we missed is caught up. */
export const weekToTell = (at: Date) => new Date(weekOf(at).getTime() - 7 * DAY).toISOString().slice(0, 10);

/** Makes a week's brief once, and sends it once. If the mail fails, the queue tries again with the same words. */
export async function tellFounders(env: Env, week: string): Promise<void> {
  const db = database(env.DATABASE_URL);
  const kept = () => db.tx("", (q) => q<{ body: string; sent_at: Date | null }>("SELECT body, sent_at FROM founder_briefs WHERE week = $1", [week]));
  if (!(await kept())[0]) {
    const body = brief(await readFacts(db, new Date(`${week}T00:00:00Z`)));
    await db.tx("", (q) => q("INSERT INTO founder_briefs (week, body) VALUES ($1, $2) ON CONFLICT DO NOTHING", [week, body]));
  }
  const [b] = await kept();
  if (!b || b.sent_at || !env.ALERT_EMAIL) return;
  await mail.send(env, { to: env.ALERT_EMAIL, subject: `CloseBook: the week from ${week}`, text: b.body });
  await db.tx("", (q) => q("UPDATE founder_briefs SET sent_at = now() WHERE week = $1", [week]));
}
