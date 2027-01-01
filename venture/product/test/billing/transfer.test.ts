// Why: the founder's plan. No free time, a bill when a month is signed, 14 days to pay it by bank transfer.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { decideDispute, settleBills } from "../../src/billing/billing.ts";
import { standingOf } from "../../src/billing/plans.ts";
import { agree, billHalf, end, givenBack, paid } from "../../src/billing/transfer.ts";
import { startClose } from "../../src/closing/start.ts";
import { database, type Query } from "../../src/db.ts";
import { Door } from "../../src/dsor/door.ts";
import { NativeNeonLedger } from "../../src/dsor/native-neon.ts";
import type { Caller } from "../../src/dsor/port.ts";
import { as } from "../people.ts";
import { appDb, demoShop, goodClose, rows, seed, TEST_RULES } from "../seed.ts";

const NOV = "2026-11";
const LATER = Date.parse("2027-01-15T00:00:00Z");

async function open(agreed = true) {
  const { companyId } = await seed(demoShop());
  const db = appDb();
  const door = new Door({ db, ledgers: { "native-neon": new NativeNeonLedger(db) }, rules: TEST_RULES, hasReceipt: async () => true, hasFile: async () => true, now: () => Date.now(), approvalMs: 60_000 });
  const olive: Caller = { companyId, memberId: "olive", via: "agent" };
  const rae: Caller = { companyId, memberId: "rae", via: "direct" };
  const person = <T,>(work: (q: Query) => Promise<T>) => database(env.OWNER_URL).tx(companyId, work);
  await person((q) => q("DELETE FROM subscriptions"));
  if (agreed) expect(await person((q) => agree(q, companyId))).toBe(true);
  return {
    companyId, olive, person,
    sign: async () => {
      const { proposalId } = (await door.propose(olive, "close_month", goodClose, "close-1", { conversationId: "c1" })) as { proposalId: string };
      await door.decide(rae, proposalId, "approve", (await door.show(rae, proposalId))!.payloadHash);
      expect(await door.execute(olive, proposalId)).toMatchObject({ status: "COMMITTED" });
    },
    /** A close that began, and where it stands. */
    job: (status: string) => person(async (q) => {
      await q("INSERT INTO matters (company_id, matter_id, member_id, status) VALUES ($1, $2, 'olive', $3)", [companyId, NOV, status]);
      await q("INSERT INTO jobs (company_id, job_id, matter_id, run, member_id, status) VALUES ($1, 'j', $2, 1, 'olive', $3)", [companyId, NOV, status]);
    }),
    half: (now = LATER) => person((q) => billHalf(q, companyId, NOV, "Nine payments have no bill.", now)),
    settle: () => settleBills(env, companyId),
    old: (days: number) => person((q) => q("UPDATE charges SET billed_at = billed_at - $1 * interval '1 day'", [days])),
    standing: () => db.tx(companyId, (q) => standingOf(q, Date.now())),
    bills: () => rows<{ band: string; amount: string }>(companyId, "SELECT band, amount::text FROM charges ORDER BY billed_at, band"),
    letters: () => rows<{ body: string }>(companyId, "SELECT body FROM outbox WHERE kind = 'billing' ORDER BY message_id"),
  };
}

describe("a shop that pays by bank transfer", () => {
  it("has no free time: nothing starts before the agreement, and then it does, before any money", async () => {
    const shop = await open(false);
    expect(await shop.standing()).toMatchObject({ status: "none", mayStart: false });
    expect(await startClose(env, shop.olive, NOV)).toMatchObject({ started: false, status: "unpaid" });
    await shop.settle();
    expect(await shop.letters()).toEqual([]);
    expect(await (await (await as(shop.companyId, "olive")).get("/billing")).text()).toContain("You have no plan yet");
    await shop.person((q) => agree(q, shop.companyId));
    expect(await shop.standing()).toMatchObject({ status: "active", mayStart: true });
    expect(await shop.person((q) => agree(q, shop.companyId))).toBe(false);
  });

  it("gets one bill of PKR 5,000 when the month is signed, and not an account number", async () => {
    const shop = await open();
    await shop.sign();
    for (let i = 0; i < 3; i++) await shop.settle();
    expect(await shop.bills()).toEqual([{ band: "month", amount: "5000.00" }]);
    const letters = await shop.letters();
    expect(letters).toHaveLength(1);
    expect(letters[0]!.body).toContain("PKR 5,000");
    expect(letters[0]!.body).toContain("never send you an account number");
    const html = await (await (await as(shop.companyId, "olive")).get("/billing")).text();
    expect(html).toContain("waits for payment");
    expect(html).not.toMatch(/stripe/i);
  });

  it("has 14 days: then no new work, until the money is there", async () => {
    const shop = await open();
    await shop.sign();
    await shop.settle();
    await shop.old(13);
    expect(await shop.standing()).toMatchObject({ status: "due", mayStart: true });
    await shop.old(2);
    expect(await shop.standing()).toMatchObject({ status: "due", mayStart: false });
    await shop.settle();
    expect((await shop.letters()).some((l) => l.body.startsWith("A bill is more than 14 days old"))).toBe(true);
    expect(await shop.person((q) => paid(q, NOV, "4000"))).toContain("5000");
    expect(await shop.standing()).toMatchObject({ mayStart: false });
    expect(await shop.person((q) => paid(q, NOV, "5000"))).toBe("");
    expect(await shop.standing()).toMatchObject({ status: "active", mayStart: true });
    expect(await shop.person((q) => paid(q, NOV, "5000"))).toContain("No bill");
  });

  it("isn't stopped while we look at a dispute. Refused, the 14 days begin again; upheld, the money goes back once", async () => {
    const shop = await open();
    await shop.sign();
    await shop.settle();
    await shop.old(20);
    expect((await (await as(shop.companyId, "olive")).form("/billing", { do: "dispute", period: NOV, note: "Two payments are wrong" })).status).toBe(303);
    expect(await shop.standing()).toMatchObject({ status: "active", mayStart: true });
    await shop.person((q) => decideDispute(q, shop.companyId, NOV, "refused", "The bills say the same."));
    expect(await shop.standing()).toMatchObject({ status: "due", mayStart: true });

    const other = await open();
    await other.sign();
    await other.settle();
    expect(await other.person((q) => paid(q, NOV, "5000"))).toBe("");
    await (await as(other.companyId, "olive")).form("/billing", { do: "dispute", period: NOV, note: "Two payments are wrong" });
    expect(await other.person((q) => givenBack(q, NOV))).toBe(false);
    await other.person((q) => decideDispute(q, other.companyId, NOV, "upheld", "You are right.", 2));
    expect(await rows(other.companyId, "SELECT off::text FROM charges")).toEqual([{ off: "1000.00" }]);
    expect(await other.person((q) => givenBack(q, NOV))).toBe(true);
    expect(await other.person((q) => givenBack(q, NOV))).toBe(false);
  });

  it("a mistake found before they pay makes the bill smaller, and ten or more make it nothing", async () => {
    for (const [mistakes, owed] of [[2, "4000"], [12, null]] as const) {
      const shop = await open();
      await shop.sign();
      await shop.settle();
      await (await as(shop.companyId, "olive")).form("/billing", { do: "dispute", period: NOV, note: "wrong" });
      await expect(shop.person((q) => decideDispute(q, shop.companyId, NOV, "upheld", "Yes."))).rejects.toThrow("how many");
      await shop.person((q) => decideDispute(q, shop.companyId, NOV, "upheld", "Yes.", mistakes));
      expect(await shop.standing()).toMatchObject({ status: owed ? "due" : "active" });
      if (!owed) continue;
      expect(await shop.person((q) => paid(q, NOV, "5000"))).toContain("4000");
      expect(await shop.person((q) => paid(q, NOV, owed))).toBe("");
      expect(await shop.person((q) => givenBack(q, NOV))).toBe(false); // they never paid it
    }
  });

  it("a plan that ended starts nothing", async () => {
    const shop = await open();
    expect(await shop.person(end)).toBe(true);
    expect(await shop.standing()).toMatchObject({ status: "ended", mayStart: false });
  });
});

describe("a month that can't be signed because the bills never came", () => {
  it("costs half, and the other half only when it is signed after all", async () => {
    const shop = await open();
    await shop.job("waiting_owner");
    expect(await shop.half(Date.parse("2026-11-30T12:00:00Z"))).toContain("isn't over");
    expect(await shop.half()).toBe("");
    expect(await shop.half()).toContain("already");
    await shop.settle();
    expect(await shop.bills()).toEqual([{ band: "half", amount: "2500.00" }]);
    expect((await shop.letters())[0]!.body).toContain("Nine payments have no bill.");
    await shop.sign();
    for (let i = 0; i < 2; i++) await shop.settle();
    expect(await shop.bills()).toEqual([{ band: "half", amount: "2500.00" }, { band: "rest", amount: "2500.00" }]);
    expect(await shop.letters()).toHaveLength(2);
    expect(await shop.person((q) => paid(q, NOV, "5000"))).toBe("");
  });

  it("the bills had come after all: the half goes whole, and a signed month costs its full price", async () => {
    const shop = await open();
    await shop.job("waiting_owner");
    await shop.half();
    await (await as(shop.companyId, "olive")).form("/billing", { do: "dispute", period: NOV, note: "We sent them" });
    await shop.person((q) => decideDispute(q, shop.companyId, NOV, "upheld", "You did."));
    expect(await shop.standing()).toMatchObject({ status: "active" });
    await shop.sign();
    await shop.settle();
    expect(await shop.bills()).toEqual([{ band: "half", amount: "2500.00" }, { band: "month", amount: "5000.00" }]);
  });

  it("never for a month that the accountant sent back, that we stopped, or that we never began", async () => {
    const none = await open();
    expect(await none.half()).toContain("no work");
    for (const status of ["sent_back", "failed", "stopped", "needs_person", "waiting_review", "closed"]) {
      const shop = await open();
      await shop.job(status);
      expect([status, await shop.half()]).toEqual([status, expect.stringContaining("aren't the reason")]);
    }
  });
});

describe("the walls", () => {
  it("Tenant isolation: one shop's bill and payment never touch another's", async () => {
    const [mine, theirs] = [await open(), await open()];
    for (const s of [mine, theirs]) { await s.sign(); await s.settle(); }
    await mine.person((q) => paid(q, NOV, "5000"));
    expect(await mine.standing()).toMatchObject({ status: "active" });
    expect(await theirs.standing()).toMatchObject({ status: "due" });
  });

  it("the Worker can't give a plan or free time, or call a bill paid, whatever a bug asks of it", async () => {
    const shop = await open(false);
    for (const sql of [
      `INSERT INTO subscriptions (company_id, status, pay_by) VALUES ('${shop.companyId}', 'active', 'transfer')`,
      `INSERT INTO subscriptions (company_id, trial_until) VALUES ('${shop.companyId}', now() + interval '9 years')`,
      "UPDATE subscriptions SET pay_by = 'transfer'", "UPDATE charges SET paid_at = now()", "UPDATE charges SET billed_at = now()",
    ]) await expect(rows(shop.companyId, sql)).rejects.toThrow(/permission denied/);
  });
});
