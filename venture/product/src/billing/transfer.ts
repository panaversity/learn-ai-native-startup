// Why: bills that are paid by bank transfer. A person here sees the money arrive, so a person writes it down, with the tables'
// owner's login: `npm run bills`. The Worker can do none of this, and our bank details are in the agreement and not here.
import type { Query } from "../db.ts";
import { cents, CURRENCY, OPEN, priceOf } from "./plans.ts";

/** The shop has signed the agreement. Months signed before this moment are free. */
export async function agree(q: Query, companyId: string): Promise<boolean> {
  if ((await q("SELECT 1 FROM subscriptions WHERE status IN ('active', 'past_due')")).length) return false;
  await q(`INSERT INTO subscriptions (company_id, status, pay_by, started_at) VALUES ($1, 'active', 'transfer', now())
    ON CONFLICT (company_id) DO UPDATE SET status = 'active', pay_by = 'transfer', started_at = now(), changed_at = now()`, [companyId]);
  return true;
}
/** What is still owed stays owed. */
export const end = async (q: Query) => (await q("UPDATE subscriptions SET status = 'ended', changed_at = now() WHERE pay_by = 'transfer' AND status = 'active' RETURNING 1")).length > 0;

/** We did the work, and nobody could sign because the bills never came. Never for a month that the accountant sent back: that one is ours. */
export async function billHalf(q: Query, companyId: string, period: string, why: string, now = Date.now()): Promise<string> {
  const [plan] = await q<{ started_at: Date }>("SELECT started_at FROM subscriptions WHERE status IN ('active', 'past_due')");
  if (!plan) return "This shop has no plan";
  const over = Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5)), 1);
  if (over > now) return "That month isn't over yet";
  if ((await q("SELECT 1 FROM charges WHERE period = $1", [period])).length) return "That month has a bill already";
  const [job] = await q<{ status: string; correlation_id: string; changed_at: Date }>("SELECT status, correlation_id, changed_at FROM jobs WHERE matter_id = $1 ORDER BY run DESC LIMIT 1", [period]);
  if (!job) return "We did no work on that month";
  // Only where the bills can be what was missing. In the others it is signed, with the accountant, or stopped through us.
  if (job.status !== "waiting_owner" && job.status !== "expired") return `That month is "${job.status}", so the missing bills aren't the reason`;
  if (job.changed_at < plan.started_at) return "That work was before the plan began";
  if ((await q("SELECT 1 FROM proposals WHERE period = $1 AND operation = 'close_month'", [period])).length) return "That month went to the accountant, so it waits for them and not for bills";
  await q("INSERT INTO charges (company_id, period, correlation_id, band, bank_lines, amount, currency, accepted_at, why) SELECT $1, $2, $3, 'half', count(*), $4, $5, now(), $6 FROM bank_lines WHERE period = $2",
    [companyId, period, job.correlation_id, priceOf("half").amount, CURRENCY, why]);
  return "";
}

/** The whole open amount of a month arrived. Anything else is refused: a person looks at it first. */
export async function paid(q: Query, period: string, amount: string): Promise<string> {
  const open = await q<{ amount: string }>(`SELECT amount::text FROM charges WHERE period = $1 AND ${OPEN} FOR UPDATE`, [period]);
  const owed = open.reduce((n, c) => n + cents(c.amount), 0);
  if (!open.length) return "No bill waits for that month";
  if (Math.round(Number(amount) * 100) !== owed) return `That month's bill is ${owed / 100}, and not ${amount}`;
  await q(`UPDATE charges SET paid_at = now() WHERE period = $1 AND ${OPEN}`, [period]);
  return "";
}
/** A dispute was upheld after they had paid, and we sent the money back. */
export const givenBack = async (q: Query, period: string) => (await q("UPDATE charges SET credited_at = now() WHERE period = $1 AND paid_at IS NOT NULL AND dispute_outcome = 'upheld' AND credited_at IS NULL RETURNING 1", [period])).length > 0;
