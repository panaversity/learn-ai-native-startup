// Why: turns accepted months into charges, and what the payment company says into what a shop may start.
import { database, type Query } from "../db.ts";
import { logFailure, logShop } from "../log.ts";
import { insertUsage } from "../usage.ts";
import { type Band, cents, CURRENCY, GRACE_DAYS, OFF_PER_MISTAKE, OPEN, priceOf, type Standing, standingOf, words } from "./plans.ts";
import { type Charge, creditMonth, makeCustomer, reportMonth, stripeFor } from "./stripe.ts";

const DAY = 86_400_000;
/** The payment company forgets our identifiers after a day. Later than this, sending again could charge twice. */
export const SURE_FOR = DAY - 3_600_000;

/** Every month that was signed and booked since the plan began. Rejected, expired and free months never get a row. */
export async function noteMonths(q: Query, companyId: string): Promise<void> {
  const months = await q<{ period: string; proposal_id: string; correlation_id: string; accepted_at: Date; lines: number; half: boolean }>(
    `SELECT p.period, p.proposal_id, p.correlation_id, a.at AS accepted_at, (SELECT count(*)::int FROM bank_lines b WHERE b.period = p.period) AS lines,
       EXISTS (SELECT 1 FROM charges c WHERE c.period = p.period AND c.band = 'half' AND c.off < c.amount) AS half
     FROM proposals p JOIN subscriptions s USING (company_id) JOIN LATERAL (SELECT max(at) AS at FROM audit WHERE proposal_id = p.proposal_id AND kind = 'transition' AND outcome = 'APPROVED') a ON true
     WHERE p.operation = 'close_month' AND p.status = 'COMMITTED' AND a.at >= s.started_at AND NOT EXISTS (SELECT 1 FROM charges c WHERE c.period = p.period AND c.band <> 'half')`);
  for (const m of months) {
    const band: Band = m.half ? "rest" : "month";
    await q("INSERT INTO charges (company_id, period, proposal_id, correlation_id, band, bank_lines, amount, currency, accepted_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING",
      [companyId, m.period, m.proposal_id, m.correlation_id, band, m.lines, priceOf(band).amount, CURRENCY, m.accepted_at]);
  }
}

/** One message for each bill by bank transfer. How to pay is in the agreement: we never send an account number, so one that arrives isn't ours. */
async function sendBills(q: Query, env: Env, companyId: string): Promise<void> {
  const bills = await q<{ period: string; band: Band; amount: string; currency: string; why: string | null }>(
    `SELECT period, band, (amount - off)::text AS amount, currency, why FROM charges c JOIN subscriptions s USING (company_id) WHERE s.pay_by = 'transfer' AND ${OPEN} AND NOT EXISTS (SELECT 1 FROM outbox o WHERE o.message_id LIKE 'bill:' || c.period || ':' || c.band || ':%')`);
  for (const b of bills) {
    const what = b.band === "month" ? `Your accountant signed ${b.period}.` : b.band === "half" ? `${b.period} couldn't be signed without the missing bills, so you pay half for it now. ${b.why}` : `${b.period} is signed after all, so here is the other half.`;
    await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, 'bill:' || $1 || ':' || $2 || ':' || member_id, member_id, 'billing', $1, $3 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING",
      [b.period, b.band, `${what} The bill is ${words(b.amount, b.currency)}. Please pay within ${GRACE_DAYS} days by bank transfer, to the account in our agreement. We never send you an account number in a message. Your bills: ${env.BASE_URL}/billing`]);
  }
}

/** Part of the ten-minute look, shop by shop. */
export async function settleBills(env: Env, companyId: string, now = Date.now()): Promise<void> {
  const db = database(env.DATABASE_URL);
  const { due, credits, unsure, standing } = await db.tx(companyId, async (q) => {
    await noteMonths(q, companyId);
    await sendBills(q, env, companyId);
    const read = (where: string, params: unknown[] = [], amount = "c.amount") => q<{ customer: string; period: string; band: string; amount: string; currency: string; accepted_at: Date }>(
      `SELECT s.stripe_customer AS customer, c.period, c.band, ${amount}::text AS amount, c.currency, c.accepted_at FROM charges c JOIN subscriptions s USING (company_id) WHERE s.pay_by = 'stripe' AND s.stripe_customer IS NOT NULL AND ${where} ORDER BY c.period`, params);
    return {
      // A month under dispute isn't charged until a person has decided. One that may have arrived already is settled first, so that a credit can follow.
      due: await read("c.reported_at IS NULL AND (c.disputed_at IS NULL OR c.dispute_outcome IS NOT NULL OR c.tried_at IS NOT NULL) AND (c.tried_at IS NULL OR c.tried_at > $1)", [new Date(now - SURE_FOR)]),
      unsure: await read("c.reported_at IS NULL AND c.tried_at <= $1", [new Date(now - SURE_FOR)]),
      credits: await read("c.reported_at IS NOT NULL AND c.off > 0 AND c.credited_at IS NULL", [], "c.off"),
      standing: await standingOf(q, now),
    };
  });
  // A shop that never had a plan isn't reminded of one.
  if (!standing.mayStart && standing.status !== "none") await tellOwners(env, companyId, new Date(now).toISOString().slice(0, 7), standing);
  // Never sent again by itself: `npm run disputes` lists them, and a person looks at Stripe.
  for (const m of unsure) logShop("billing.unsure", { companyId, period: m.period });
  const stripe = due.length + credits.length ? stripeFor(env) : null;
  if (!stripe) return;
  const each = async (rows: typeof due, what: string, work: (c: Charge) => Promise<void>, done: "reported_at" | "credited_at") => {
    for (const { accepted_at, ...row } of rows) {
      try {
        // Written before the call: after a crash we know that it may have arrived, and since when.
        await db.tx(companyId, (q) => q("UPDATE charges SET tried_at = COALESCE(tried_at, now()) WHERE period = $1 AND band = $2", [row.period, row.band]));
        await work({ ...row, companyId, acceptedAt: accepted_at });
        await db.tx(companyId, (q) => q(`UPDATE charges SET ${done} = now() WHERE period = $1 AND band = $2 AND ${done} IS NULL`, [row.period, row.band]));
        logShop(what, { companyId, period: row.period });
      } catch (error) { logFailure(`${what} will be tried again`, error); }
    }
  };
  await each(due, "billing.month", (c) => reportMonth(stripe, c), "reported_at");
  await each(credits, "billing.credit", (c) => creditMonth(stripe, c), "credited_at");
}

/** Once a month, so that nobody finds out from a refusal. */
const tellOwners = (env: Env, companyId: string, month: string, s: Standing) => database(env.DATABASE_URL).tx(companyId, (q) =>
  q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, $1 || ':' || member_id, member_id, 'billing', $2, $3 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING",
    [`billing:${month}`, month, `${s.status === "due" ? `A bill is more than ${GRACE_DAYS} days old` : "Your shop has no paid plan now"}, so CloseBook starts no new work. Your books stay open to read, and a month that has begun goes on. To go on: ${env.BASE_URL}/billing`]));

export async function customerOf(env: Env, companyId: string): Promise<string | null> {
  const [s] = await database(env.DATABASE_URL).tx(companyId, (q) => q<{ stripe_customer: string | null }>("SELECT stripe_customer FROM subscriptions"));
  return s?.stripe_customer ?? null;
}
export async function ensureCustomer(env: Env, companyId: string): Promise<string> {
  const known = await customerOf(env, companyId);
  if (known) return known;
  const made = await makeCustomer(stripeFor(env)!, companyId);
  await database(env.DATABASE_URL).tx(companyId, (q) => q("INSERT INTO subscriptions (company_id, stripe_customer) VALUES ($1, $2) ON CONFLICT (company_id) DO UPDATE SET stripe_customer = COALESCE(subscriptions.stripe_customer, EXCLUDED.stripe_customer)", [companyId, made]));
  return (await customerOf(env, companyId))!;
}

const OURS = { active: "active", trialing: "active", past_due: "past_due", unpaid: "ended", canceled: "ended", paused: "ended", incomplete: null, incomplete_expired: "ended" } as const;

/** The payment company tells us that something changed. We don't believe the message's words: we ask what is true now, so an old or repeated message does no harm. */
export async function stripeWebhook(request: Request, env: Env): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET || request.method !== "POST") return new Response("Not found", { status: 404 });
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(await request.text(), request.headers.get("stripe-signature") ?? "", env.STRIPE_WEBHOOK_SECRET);
  } catch { return new Response("Bad signature", { status: 401 }); }
  if (event.type !== "customer.subscription.created" && event.type !== "customer.subscription.updated" && event.type !== "customer.subscription.deleted") return Response.json({ status: "not for us" });

  const now = await stripe.subscriptions.retrieve(event.data.object.id);
  const customer = typeof now.customer === "string" ? now.customer : now.customer.id;
  const db = database(env.DATABASE_URL);
  // The shop is the one we made this customer for. What the message says about a shop isn't read.
  const [shop] = await db.tx("", async (q) => {
    await q("SELECT set_config('app.stripe_customer', $1, true)", [customer]);
    return q<{ company_id: string }>("SELECT company_id FROM subscriptions WHERE stripe_customer = $1", [customer]);
  });
  const status = OURS[now.status as keyof typeof OURS] ?? null;
  if (!shop || !status) return Response.json({ status: "nothing to do" });
  await db.tx(shop.company_id, (q) => q(
    `UPDATE subscriptions SET changed_at = CASE WHEN status = $1 THEN changed_at ELSE now() END, status = $1, stripe_subscription = $2, started_at = COALESCE(started_at, to_timestamp($3))
     WHERE pay_by = 'stripe' AND ($1 <> 'ended' OR stripe_subscription = $2)`, [status, now.id, now.created])); // the end of an older plan doesn't end the one they have
  logShop("billing.status", { companyId: shop.company_id, status });
  return Response.json({ status: "taken" });
}

/** A person here decides, with the tables' owner's login. Upheld means that our work was wrong, so our own quality numbers hear of it too.
 *  Each mistake takes PKR 500 off. A half that we should never have billed goes whole: its bills had come. */
export async function decideDispute(q: Query, companyId: string, period: string, outcome: "upheld" | "refused", answer: string, mistakes = 0): Promise<boolean> {
  const open = await q<{ correlation_id: string; band: string; amount: string; currency: string }>("SELECT correlation_id, band, amount::text, currency FROM charges WHERE period = $1 AND disputed_at IS NOT NULL AND dispute_outcome IS NULL ORDER BY band DESC FOR UPDATE", [period]);
  const [c] = open;
  if (!c) return false;
  const unsigned = open.length === 1 && c.band === "half" && !(await q("SELECT 1 FROM charges WHERE period = $1 AND band = 'rest'", [period])).length;
  if (outcome === "upheld" && !unsigned && !(Number.isInteger(mistakes) && mistakes > 0)) throw new Error("Say how many mistakes of ours there were");
  let left = outcome === "refused" ? 0 : unsigned ? cents(c.amount) : mistakes * cents(OFF_PER_MISTAKE);
  let off = 0;
  for (const row of open) {
    const now = Math.min(left, cents(row.amount));
    left -= now; off += now;
    // The mistakes were fewer than one half of the month: nothing is left to take off the other.
    await q("UPDATE charges SET dispute_outcome = $1, dispute_answer = $2, decided_at = now(), off = $3 WHERE period = $4 AND band = $5", [now ? "upheld" : "refused", answer, now / 100, period, row.band]);
  }
  if (off) await insertUsage(q, companyId, { key: `dispute:${period}`, correlationId: c.correlation_id, job: `close:${period}`, part: "review", work: "dispute", review: { outcome: "corrected", minutes: null } });
  await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, 'dispute:' || $1 || ':' || $3 || ':' || member_id, member_id, 'billing', $1, $2 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING",
    [period, `About the month ${period} that you disputed: ${off ? `you are right, and ${words(off / 100, c.currency)} comes off` : "we looked, and we think the charge is right"}. ${answer}`, c.band]);
  return true;
}
