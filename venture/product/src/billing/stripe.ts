// Why: the only place that talks to the payment company. No card detail ever passes through us, a chat or a model.
import Stripe from "stripe";
import { cents, priceOf, PRICES } from "./plans.ts";

export type Charge = { companyId: string; customer: string; period: string; band: string; amount: string; currency: string; acceptedAt: Date };

/** A live key moves real money. It is refused until somebody has set STRIPE_LIVE by hand. */
export function stripeFor(env: Env): Stripe | null {
  const key = env.STRIPE_KEY;
  if (!key) return null;
  if (!/^(sk|rk)_test_/.test(key) && (env.STRIPE_LIVE as string) !== "yes") throw new Error("STRIPE_KEY isn't a test key, and STRIPE_LIVE isn't yes");
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 1, timeout: 10_000 });
}

/** The shop's customer there. It holds our ID of the shop, and no name. */
export const makeCustomer = async (stripe: Stripe, companyId: string): Promise<string> =>
  (await stripe.customers.create({ metadata: { company_id: companyId } }, { idempotencyKey: `customer:${companyId}` })).id;

/** The payment company's own page, where the owner gives a card. */
export async function payPage(stripe: Stripe, env: Env, customer: string): Promise<string> {
  const prices = env.STRIPE_PRICES.split(",").filter(Boolean);
  if (prices.length !== PRICES.length) throw new Error("STRIPE_PRICES needs one price for each line of PRICES");
  const back = `${env.BASE_URL}/billing`;
  const { url } = await stripe.checkout.sessions.create({ mode: "subscription", customer, line_items: prices.map((price) => ({ price })), success_url: back, cancel_url: back });
  if (!url) throw new Error("No payment page came back");
  return url;
}
/** Where they change the card, see invoices or end the plan. */
export const managePage = async (stripe: Stripe, env: Env, customer: string) => (await stripe.billingPortal.sessions.create({ customer, return_url: `${env.BASE_URL}/billing` })).url;

export const keyOf = (c: Pick<Charge, "companyId" | "period" | "band">, what: "month" | "credit") => `${what}:${c.companyId}:${c.period}${c.band === "month" ? "" : `:${c.band}`}`;

/** Says once that a month was accepted. The payment company drops a second one with the same identifier, for a day at least. */
export async function reportMonth(stripe: Stripe, c: Charge): Promise<void> {
  await stripe.billing.meterEvents.create({
    event_name: priceOf(c.band).event, identifier: keyOf(c, "month"), timestamp: Math.floor(c.acceptedAt.getTime() / 1000),
    payload: { stripe_customer_id: c.customer, value: "1" },
  }, { idempotencyKey: keyOf(c, "month") });
}

/** Gives the money for one month back against the next invoice. It looks first, so trying again never gives it twice. */
export async function creditMonth(stripe: Stripe, c: Charge): Promise<void> {
  const key = keyOf(c, "credit");
  for await (const t of stripe.customers.listBalanceTransactions(c.customer, { limit: 100 })) if (t.metadata?.credit === key) return;
  await stripe.customers.createBalanceTransaction(c.customer, { amount: -cents(c.amount), currency: c.currency.toLowerCase(), description: `Credit for ${c.period}`, metadata: { credit: key } }, { idempotencyKey: key });
}
