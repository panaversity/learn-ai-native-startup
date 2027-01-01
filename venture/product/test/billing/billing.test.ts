// Why: money. A shop pays once for a month its accountant signed, never for another shop's, and never in a chat.
import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decideDispute, ensureCustomer, settleBills, SURE_FOR } from "../../src/billing/billing.ts";
import { cents, PRICES, standingOf, words } from "../../src/billing/plans.ts";
import { stripeFor } from "../../src/billing/stripe.ts";
import { startClose } from "../../src/closing/start.ts";
import { database } from "../../src/db.ts";
import { erase, NotNow } from "../../src/deletion/records.ts";
import { Door } from "../../src/dsor/door.ts";
import { NativeNeonLedger } from "../../src/dsor/native-neon.ts";
import type { Caller } from "../../src/dsor/port.ts";
import { onSchedule, consume, type Work } from "../../src/events.ts";
import { makeKey } from "../../src/platform/keys.ts";
import { authorize } from "../mcp/connect.ts";
import { callTool } from "../long-work/rpc.ts";
import { as, browser } from "../people.ts";
import { appDb, demoShop, goodClose, rows, seed, TEST_RULES } from "../seed.ts";
import { fakeStripe } from "./fake-stripe.ts";

const NOV = "2026-11";
let stripe: ReturnType<typeof fakeStripe>;
beforeEach(() => { stripe = fakeStripe(); });
afterEach(() => vi.restoreAllMocks());

async function open() {
  const { companyId } = await seed(demoShop());
  const db = appDb();
  const door = new Door({ db, ledgers: { "native-neon": new NativeNeonLedger(db) }, rules: TEST_RULES, hasReceipt: async () => true, hasFile: async () => true, now: () => Date.now(), approvalMs: 60_000 });
  const olive: Caller = { companyId, memberId: "olive", via: "agent" };
  const rae: Caller = { companyId, memberId: "rae", via: "direct" };
  const ask = async (key = "close-1") => ((await door.propose(olive, "close_month", goodClose, key, { conversationId: "c1" })) as { proposalId: string }).proposalId;
  const say = async (id: string, what: "approve" | "reject") => door.decide(rae, id, what, (await door.show(rae, id))!.payloadHash);
  const asOwner = <T,>(sql: string, params: unknown[] = []) => database(env.OWNER_URL).tx(companyId, (q) => q<T & Record<string, unknown>>(sql, params));
  return {
    companyId, olive, ask, say, asOwner,
    sign: async () => { const id = await ask(); await say(id, "approve"); expect(await door.execute(olive, id)).toMatchObject({ status: "COMMITTED" }); },
    pays: async () => { const customer = await ensureCustomer(env, companyId); return { customer, ...(await stripe.subscribe(customer)) }; },
    ranOut: () => asOwner("UPDATE subscriptions SET trial_until = now() - interval '1 day'"),
    settle: (now?: number) => settleBills(env, companyId, now),
    charges: () => rows<{ period: string; amount: string; reported_at: Date | null; credited_at: Date | null }>(companyId, "SELECT * FROM charges"),
    standing: () => db.tx(companyId, (q) => standingOf(q, Date.now())),
  };
}

describe("what is charged", () => {
  it("a month the accountant signed, once, however often we look and report", async () => {
    const shop = await open();
    const { customer } = await shop.pays();
    await shop.sign();
    for (let i = 0; i < 3; i++) await shop.settle();
    expect(stripe.invoice(customer)).toEqual({ months: 1, total: 500_000 });
    expect(stripe.state.sent.filter((s) => s.path.endsWith("meter_events"))).toHaveLength(1);
  });

  it("the report arrived and its answer didn't: it is sent again, and charged once", async () => {
    const shop = await open();
    const { customer } = await shop.pays();
    await shop.sign();
    stripe.state.lose = (path) => path.endsWith("meter_events");
    await shop.settle();
    expect((await shop.charges())[0]!.reported_at).toBeNull();
    stripe.state.lose = null;
    await shop.settle();
    expect((await shop.charges())[0]!.reported_at).not.toBeNull();
    expect(stripe.invoice(customer).months).toBe(1);
  });

  it("after a day without an answer it isn't sent again by itself: they may have forgotten the first", async () => {
    const shop = await open();
    await shop.pays();
    await shop.sign();
    stripe.state.lose = (path) => path.endsWith("meter_events");
    await shop.settle();
    stripe.state.lose = null;
    const before = stripe.state.sent.length;
    await shop.settle(Date.now() + SURE_FOR + 60_000);
    expect(stripe.state.sent).toHaveLength(before);
  });

  it("nothing for a month that was sent back, that waits, or that was signed before the plan began", async () => {
    const [rejected, waiting, before] = [await open(), await open(), await open()];
    await before.sign();
    const customers = [await rejected.pays(), await waiting.pays()].map((p) => p.customer);
    const late = await ensureCustomer(env, before.companyId);
    await stripe.subscribe(late, Math.floor(Date.now() / 1000) + 60);
    await rejected.say(await rejected.ask(), "reject");
    await waiting.ask();
    for (const s of [rejected, waiting, before]) await s.settle();
    for (const c of [...customers, late]) expect(stripe.invoice(c)).toEqual({ months: 0, total: 0 });
  });

  it("the founder's price, in whole paisa, and half of it is exactly half", () => {
    expect(PRICES.map((p) => cents(p.amount))).toEqual([500_000, 250_000]);
    expect(words("5000.00")).toBe("PKR 5,000");
  });

  it("Tenant isolation: one shop's month never reaches another's invoice", async () => {
    const [mine, theirs] = [await open(), await open()];
    const [me, them] = [await mine.pays(), await theirs.pays()];
    await mine.sign();
    await Promise.all([mine.settle(), theirs.settle()]);
    expect(stripe.invoice(me.customer).months).toBe(1);
    expect(stripe.invoice(them.customer)).toEqual({ months: 0, total: 0 });
    expect(await theirs.charges()).toEqual([]);
    expect(stripe.state.customers.get(me.customer)).toBe(mine.companyId);
    // The Worker can't set a price or decide a dispute, whatever a bug asks of it.
    for (const sql of ["UPDATE charges SET amount = 0", "UPDATE charges SET dispute_outcome = 'upheld'", "UPDATE subscriptions SET trial_until = now() + interval '9 years'", "UPDATE charges SET off = 1", "DELETE FROM charges"]) await expect(rows(mine.companyId, sql)).rejects.toThrow(/permission denied/);
  });
});

describe("a dispute", () => {
  it("upheld: PKR 500 comes back for each mistake, once, the shop is told, and our own numbers call the month corrected", async () => {
    const shop = await open();
    const { customer } = await shop.pays();
    await shop.sign();
    await shop.settle();
    const owner = await as(shop.companyId, "olive");
    expect((await owner.form("/billing", { do: "dispute", period: NOV, note: "Two lines were sorted wrong" })).status).toBe(303);
    expect((await owner.form("/billing", { do: "dispute", period: NOV, note: "again" })).status).toBe(409);
    const decide = () => database(env.OWNER_URL).tx(shop.companyId, (q) => decideDispute(q, shop.companyId, NOV, "upheld", "We looked, and they were.", 2));
    expect(await decide()).toBe(true);
    expect(await decide()).toBe(false);
    stripe.state.lose = (path) => path.endsWith("balance_transactions"); // it arrived, and its answer didn't
    await shop.settle();
    stripe.state.lose = null;
    await shop.settle();
    await shop.settle();
    expect(stripe.invoice(customer)).toEqual({ months: 1, total: 400_000 });
    expect(await rows(shop.companyId, "SELECT outcome FROM usage WHERE work = 'dispute'")).toEqual([{ outcome: "corrected" }]);
    expect(await (await owner.get("/billing")).text()).toContain("PKR 1,000 comes off");
  });

  it("while a person looks, a month that isn't charged yet isn't charged; refused, it is", async () => {
    const shop = await open();
    const { customer } = await shop.pays();
    await shop.sign();
    // Noted, and disputed before it was sent
    await shop.asOwner("INSERT INTO charges (company_id, period, proposal_id, correlation_id, band, bank_lines, amount, currency, accepted_at, disputed_at, disputed_by, dispute_note) VALUES ($1, $2, 'p', 'c', 'month', 3, 5000, 'PKR', now(), now(), 'olive', 'wrong')", [shop.companyId, NOV]);
    await shop.settle();
    expect(stripe.invoice(customer).months).toBe(0);
    await database(env.OWNER_URL).tx(shop.companyId, (q) => decideDispute(q, shop.companyId, NOV, "refused", "The lines are as you confirmed them."));
    await shop.settle();
    expect(stripe.invoice(customer)).toEqual({ months: 1, total: 500_000 });
  });
});

describe("a dispute while we don't know if the month arrived", () => {
  it("settles that first, so that the money still comes back: never more than the month", async () => {
    const shop = await open();
    const { customer } = await shop.pays();
    await shop.sign();
    stripe.state.lose = (path) => path.endsWith("meter_events");
    await shop.settle();
    stripe.state.lose = null;
    await (await as(shop.companyId, "olive")).form("/billing", { do: "dispute", period: NOV, note: "wrong" });
    await database(env.OWNER_URL).tx(shop.companyId, (q) => decideDispute(q, shop.companyId, NOV, "upheld", "Yes.", 20));
    await shop.settle();
    await shop.settle();
    expect(stripe.invoice(customer)).toEqual({ months: 1, total: 0 });
  });
});

describe("a shop that doesn't pay", () => {
  it("reads, and starts nothing: page, API, key, AI app, chat, process and schedule", async () => {
    const shop = await open();
    await shop.asOwner("INSERT INTO close_schedule VALUES ($1, 'olive', 1)", [shop.companyId]);
    const { access } = await authorize(shop.companyId, "olive");
    const made = await appDb().tx(shop.companyId, (q) => makeKey(q, shop.companyId, "olive", "till", ["books:read", "close:start"]));
    await shop.ranOut();
    const owner = await as(shop.companyId, "olive");
    const byKey = (tool: string, body: object) => exports.default.fetch(`https://closebook.test/api/v1/tools/${tool}`, { method: "POST", headers: { authorization: `Bearer ${made!.key}` }, body: JSON.stringify(body) });

    const api = await owner.post("/api/v1/closes", { period: NOV });
    expect([api.status, ((await api.json()) as { url: string }).url]).toEqual([402, "https://closebook.test/billing"]);
    expect((await owner.post("/api/v1/messages", { id: "m1", text: "hello" })).status).toBe(402);
    expect((await owner.upload("/records", new FormData())).status).toBe(402);
    const keyed = await byKey("start_close", { period: NOV });
    expect([keyed.status, await keyed.text()]).toEqual([402, expect.stringContaining("PAYMENT_NEEDED")]);
    expect((await callTool(access, "start_close", { period: NOV })).result).toMatchObject({ isError: true });
    expect(await startClose(env, shop.olive, NOV)).toMatchObject({ started: false, status: "unpaid" });
    const work: Work[] = [];
    await onSchedule({ ...env, EVENTS: { send: async (w: Work) => void work.push(w) } } as unknown as Env, "0 6 * * *", new Date("2026-12-03T06:00:00Z"));
    const ours = work.filter((w) => "companyId" in w && w.companyId === shop.companyId);
    expect(ours).toHaveLength(1);
    await consume({ queue: "closebook-staging-events", messages: ours.map((body, i) => ({ id: `m${i}`, timestamp: new Date(), body, ack() {}, retry() {} })) } as unknown as MessageBatch<Work>, env);
    expect(await rows(shop.companyId, "SELECT 1 FROM jobs")).toEqual([]);

    expect((await owner.get(`/api/v1/transactions?period=${NOV}`)).status).toBe(200);
    expect((await byKey("get_close_status", { period: NOV })).status).toBe(200);
    expect((await callTool(access, "get_close_status", { period: NOV })).result.isError).toBeUndefined();
    expect((await rows<{ reason: string }>(shop.companyId, "SELECT reason FROM audit WHERE outcome = 'DENY'")).every((r) => r.reason.startsWith("PAYMENT_NEEDED"))).toBe(true);
  });

  it("is told by us once a month, and an app sends the person to our own page, never to a form in the chat", async () => {
    const shop = await open();
    const { access } = await authorize(shop.companyId, "olive");
    await shop.ranOut();
    await shop.settle();
    await shop.settle();
    expect(await rows(shop.companyId, "SELECT to_member FROM outbox WHERE kind = 'billing'")).toEqual([{ to_member: "olive" }]);

    const asked = await callTool(access, "start_close", { period: NOV }, { elicitation: { url: {} } });
    expect(asked.result).toMatchObject({ resultType: "input_required", inputRequests: { pay: { method: "elicitation/create", params: { mode: "url", url: "https://closebook.test/plans" } } } });
    expect(JSON.stringify(asked)).not.toMatch(/requestedSchema|stripe\.com/);
    // They said yes, and haven't paid: the app's word changes nothing, and it isn't asked for ever.
    const after = await callTool(access, "start_close", { period: NOV }, { elicitation: { url: {} } }, { inputResponses: { pay: { action: "accept" } } });
    expect(after.result).toMatchObject({ isError: true });
    // An app that can't open a page gets the same link in words.
    const words = await callTool(access, "start_close", { period: NOV });
    expect(words.result.content[0].text).toContain("https://closebook.test/plans");
    // OpenAI's directory refuses an app that leads to a page where a person buys: the page explains, and nothing more.
    expect(JSON.stringify([asked, words])).not.toContain("/billing");
    const plans = await (await browser().get("/plans")).text();
    expect(plans).toContain("What CloseBook costs");
    expect(plans).not.toMatch(/<form|<button|\/billing|stripe/i);
    // Paid: the same call works.
    await shop.pays();
    expect((await callTool(access, "start_close", { period: NOV })).result.isError).toBeUndefined();
  });

  it("goes on for two weeks after a payment failed, and not longer", async () => {
    const shop = await open();
    await shop.ranOut();
    const { id } = await shop.pays();
    expect(await shop.standing()).toMatchObject({ status: "active", mayStart: true });
    stripe.state.subscriptions.get(id)!.status = "past_due";
    await stripe.tell(id);
    expect(await shop.standing()).toMatchObject({ status: "past_due", mayStart: true });
    await shop.asOwner("UPDATE subscriptions SET changed_at = now() - interval '15 days'");
    await stripe.tell(id); // hearing it again doesn't start the two weeks again
    expect(await shop.standing()).toMatchObject({ status: "past_due", mayStart: false });
  });
});

describe("what the payment company tells us", () => {
  it("counts only with its signature, and even then we ask what is true", async () => {
    const [shop, other] = [await open(), await open()];
    const { customer, id } = await shop.pays();
    expect((await stripe.tell(id, { secret: "whsec_somebody_else" })).status).toBe(401);
    stripe.state.subscriptions.get(id)!.status = "canceled";
    // An old message, and one that names another shop: neither is read.
    await stripe.tell(id, { claims: { status: "active", customer: "cus_other", metadata: { company_id: other.companyId } } });
    expect(await shop.standing()).toMatchObject({ status: "ended", mayStart: false });
    expect(await other.standing()).toMatchObject({ status: "trial" });
    // They came back with a new plan. The end of the old one, told late, doesn't end it.
    await stripe.subscribe(customer);
    await stripe.tell(id);
    expect(await shop.standing()).toMatchObject({ status: "active" });
  });

  it("a live key is refused until a person has said so", () => {
    expect(() => stripeFor({ ...env, STRIPE_KEY: "sk_live_x" } as Env)).toThrow("STRIPE_LIVE");
    expect(stripeFor({ ...env, STRIPE_KEY: "" } as Env)).toBeNull();
  });
});

describe("the page", () => {
  it("is the owner's, opens Stripe's own page, and offers no second plan", async () => {
    const shop = await open();
    for (const who of ["rae", "vic"]) expect((await (await as(shop.companyId, who)).get("/billing")).status).toBe(403);
    const owner = await as(shop.companyId, "olive");
    const html = await (await owner.form("/billing", { do: "pay" })).text();
    expect(html).toContain("https://checkout.stripe.com/c/cus_");
    expect((await owner.form("/billing", { do: "pay" }, { origin: "https://elsewhere.example" })).status).toBe(403);
    await shop.pays();
    expect((await owner.form("/billing", { do: "pay" })).status).toBe(303);
    expect(await (await owner.form("/billing", { do: "manage" })).text()).toContain("https://billing.stripe.com/");
    expect(await (await owner.get("/billing")).text()).toContain("Your plan is active");
  });

  it("a shop that still pays can't be deleted before its plan is ended", async () => {
    const shop = await open();
    await shop.pays();
    await expect(erase(database(env.OWNER_URL), async () => null, shop.companyId, null, "owner")).rejects.toThrow(NotNow);
  });
});
