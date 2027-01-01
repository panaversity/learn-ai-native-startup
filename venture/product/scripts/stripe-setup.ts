// Why: makes our plan at Stripe from src/billing/plans.ts, so that the price on our page and the price they charge
// can't differ. Run: npm run stripe:setup   with STRIPE_KEY, a TEST key. Running it again changes nothing.
import Stripe from "stripe";
import { BANDS, cents, CURRENCY } from "../src/billing/plans.ts";

const key = process.env.STRIPE_KEY ?? "";
if (!/^(sk|rk)_test_/.test(key)) throw new Error("Set STRIPE_KEY to a test key: sk_test_…");
const stripe = new Stripe(key, { maxNetworkRetries: 2 });

const keyOf = (b: (typeof BANDS)[number]) => `closebook_${b.band}_${cents(b.amount)}_${CURRENCY.toLowerCase()}`;
const known = new Map((await stripe.prices.list({ lookup_keys: BANDS.map(keyOf), active: true, limit: 10 })).data.map((p) => [p.lookup_key, p.id]));
const meters = (await stripe.billing.meters.list({ status: "active", limit: 100 })).data;
const ids: string[] = [];
for (const b of BANDS) {
  const lookup = keyOf(b);
  const meter = meters.find((m) => m.event_name === b.event) ?? (await stripe.billing.meters.create({ display_name: `Closed months, ${b.band}`, event_name: b.event, default_aggregation: { formula: "sum" } }));
  ids.push(known.get(lookup) ?? (await stripe.prices.create({
    lookup_key: lookup, currency: CURRENCY.toLowerCase(), unit_amount: cents(b.amount),
    recurring: { interval: "month", usage_type: "metered", meter: meter.id },
    product_data: { name: `Month signed by your accountant, ${b.upTo === Infinity ? "large" : `up to ${b.upTo} bank lines`}` },
  }, { idempotencyKey: `price:${lookup}` })).id);
}
console.log(`Put this in cloudflare.config.ts, or in .dev.vars on your own computer:\nSTRIPE_PRICES=${ids.join(",")}`);
