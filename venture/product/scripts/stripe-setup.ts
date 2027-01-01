// Why: makes our plan at Stripe from src/billing/plans.ts, so that the price on our page and the price they charge
// can't differ. Run: npm run stripe:setup   with STRIPE_KEY, a TEST key. Running it again changes nothing.
// The demo uses it too: npm run demo -- --fresh --ready --stripe
import Stripe from "stripe";
import { cents, CURRENCY, PRICES } from "../src/billing/plans.ts";

/** Never with a live key. */
export function testStripe(key = ""): Stripe {
  if (!/^(sk|rk)_test_/.test(key)) throw new Error("STRIPE_KEY must be a test key: sk_test_…");
  return new Stripe(key, { maxNetworkRetries: 2, httpClient: Stripe.createFetchHttpClient() });
}

const keyOf = (b: (typeof PRICES)[number]) => `closebook_${b.price}_${cents(b.amount)}_${CURRENCY.toLowerCase()}`;
/** The IDs of our prices there, in the order of PRICES. */
export async function makePrices(stripe: Stripe): Promise<string[]> {
  const known = new Map((await stripe.prices.list({ lookup_keys: PRICES.map(keyOf), active: true, limit: 10 })).data.map((p) => [p.lookup_key, p.id]));
  const meters = (await stripe.billing.meters.list({ status: "active", limit: 100 })).data;
  const ids: string[] = [];
  for (const b of PRICES) {
    const lookup = keyOf(b);
    const meter = meters.find((m) => m.event_name === b.event) ?? (await stripe.billing.meters.create({ display_name: `CloseBook: ${b.price}`, event_name: b.event, default_aggregation: { formula: "sum" } }));
    ids.push(known.get(lookup) ?? (await stripe.prices.create({
      lookup_key: lookup, currency: CURRENCY.toLowerCase(), unit_amount: cents(b.amount),
      recurring: { interval: "month", usage_type: "metered", meter: meter.id },
      product_data: { name: b.name },
    }, { idempotencyKey: `price:${lookup}` })).id);
  }
  return ids;
}

/** For one run of the demo: Stripe tells its link what changed. Gives the secret of their signature, and how to take it away. */
export async function listenAt(stripe: Stripe, link: string): Promise<{ secret: string; remove: () => Promise<unknown> }> {
  const hook = await stripe.webhookEndpoints.create({ url: `${link}/events/stripe`, description: "A CloseBook demo. Safe to delete", enabled_events: ["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"] });
  return { secret: hook.secret!, remove: () => stripe.webhookEndpoints.del(hook.id) };
}

if (process.argv[1]?.endsWith("stripe-setup.ts")) console.log(`Put this in cloudflare.config.ts, or in .dev.vars on your own computer:\nSTRIPE_PRICES=${(await makePrices(testStripe(process.env.STRIPE_KEY))).join(",")}`);
