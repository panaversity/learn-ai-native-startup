// Why: the payment company's side, made up. It keeps what the real one would, so a test can read a shop's invoice.
import { env, exports } from "cloudflare:workers";
import Stripe from "stripe";
import { vi } from "vitest";
import { cents, PRICES } from "../../src/billing/plans.ts";

type Sent = { method: string; path: string; body: URLSearchParams; key: string | null };
const answer = (json: object, status = 200) => Response.json(json, { status });

export function fakeStripe() {
  const state = {
    sent: [] as Sent[], subscriptions: new Map<string, { customer: string; status: string; created: number }>(), customers: new Map<string, string>(),
    months: new Map<string, { customer: string; event: string }>(), credits: [] as { customer: string; amount: number; metadata: Record<string, string> }[],
    /** Runs before the answer: throw to lose the answer after the work was done. */
    lose: null as null | ((path: string) => boolean),
  };
  const real = globalThis.fetch;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input as RequestInfo, init as RequestInit);
    const { hostname, pathname: path } = new URL(request.url);
    if (hostname !== "api.stripe.com") return real(request);
    const body = new URLSearchParams(request.method === "POST" ? await request.text() : "");
    state.sent.push({ method: request.method, path, body, key: request.headers.get("idempotency-key") });
    const out = work(request.method, path, body);
    if (state.lose?.(path)) return answer({ error: { type: "api_error", message: "made up" } }, 500);
    return out;
  });
  const work = (method: string, path: string, b: URLSearchParams): Response => {
    const customer = /^\/v1\/customers\/(\w+)\/balance_transactions$/.exec(path)?.[1];
    if (customer && method === "GET") return answer({ object: "list", url: path, has_more: false, data: state.credits.filter((c) => c.customer === customer) });
    if (customer) { state.credits.push({ customer, amount: Number(b.get("amount")), metadata: { credit: b.get("metadata[credit]")! } }); return answer({ id: "cbtxn_1" }); }
    if (path === "/v1/customers") { const id = `cus_${crypto.randomUUID().slice(0, 8)}`; state.customers.set(id, b.get("metadata[company_id]")!); return answer({ id }); }
    if (path === "/v1/checkout/sessions") return answer({ id: "cs_1", url: `https://checkout.stripe.com/c/${b.get("customer")}` });
    if (path === "/v1/billing_portal/sessions") return answer({ id: "bps_1", url: `https://billing.stripe.com/p/${b.get("customer")}` });
    if (path === "/v1/billing/meter_events") {
      const id = b.get("identifier")!; // the second with the same identifier is dropped
      if (!state.months.has(id)) state.months.set(id, { customer: b.get("payload[stripe_customer_id]")!, event: b.get("event_name")! });
      return answer({ object: "billing.meter_event", identifier: id });
    }
    const sub = /^\/v1\/subscriptions\/(\w+)$/.exec(path)?.[1];
    const s = sub && state.subscriptions.get(sub);
    return s ? answer({ id: sub, object: "subscription", ...s }) : answer({ error: { message: "made up: no such thing" } }, 404);
  };

  /** Their message to us, signed with our shared secret unless a test says otherwise. */
  const tell = async (sub: string, { secret = env.STRIPE_WEBHOOK_SECRET as string, claims = {} } = {}) => {
    const payload = JSON.stringify({ id: `evt_${crypto.randomUUID()}`, object: "event", type: "customer.subscription.updated", data: { object: { id: sub, ...claims } } });
    const signature = await new Stripe("sk_test_x").webhooks.generateTestHeaderStringAsync({ payload, secret });
    return exports.default.fetch("https://closebook.test/events/stripe", { method: "POST", headers: { "stripe-signature": signature }, body: payload });
  };
  return {
    ...state, state, tell,
    /** The next invoice of one customer, in cents. */
    invoice: (customer: string) => {
      const months = [...state.months.values()].filter((m) => m.customer === customer);
      const credit = state.credits.filter((c) => c.customer === customer).reduce((n, c) => n + c.amount, 0);
      return { months: months.length, total: months.reduce((n, m) => n + cents(PRICES.find((b) => b.event === m.event)!.amount), 0) + credit };
    },
    /** They paid: a subscription begins, and Stripe tells us. */
    async subscribe(customer: string, created = 1_700_000_000) {
      const id = `sub_${crypto.randomUUID().slice(0, 8)}`;
      state.subscriptions.set(id, { customer, status: "active", created });
      return { id, told: await tell(id) };
    },
  };
}
