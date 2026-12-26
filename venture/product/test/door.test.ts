// Why: the governed door, tested by the DSoR requirement each rule comes from.
import { describe, expect, it } from "vitest";
import { database } from "../src/db.ts";
import { Door } from "../src/dsor/door.ts";
import { FakeLedger } from "../src/dsor/fake.ts";
import { NativeNeonLedger } from "../src/dsor/native-neon.ts";
import type { Caller } from "../src/dsor/port.ts";
import type { Rule } from "../src/rules/rules.ts";
import { appDb, demoShop, goodClose, line, rows, seed, type Shop, TEST_RULES, usd } from "./seed.ts";

const NOW = Date.parse("2026-12-01T09:00:00Z");
const HASH = "a".repeat(64);
const expense = { receiptId: HASH, supplier: "Corner Shop", date: "2026-11-25", money: usd("60.00"), what: "cleaning cloths", paidFrom: "bank" as const };

async function open(over: Partial<Shop> = {}, options: { rules?: Rule[]; adapter?: string } = {}) {
  const shop = await seed(demoShop(options.adapter ?? "fake", over));
  const fake = new FakeLedger([shop]);
  const clock = { now: NOW };
  const door = new Door({
    db: appDb(),
    ledgers: { fake, "native-neon": new NativeNeonLedger(appDb()) },
    rules: options.rules ?? TEST_RULES,
    hasReceipt: async () => true, hasFile: async () => true,
    now: () => clock.now,
    approvalMs: 60_000,
  });
  const agent: Caller = { companyId: shop.companyId, memberId: "olive", via: "agent" };
  const reviewer: Caller = { companyId: shop.companyId, memberId: "rae", via: "direct" };
  const audit = () => rows<{ kind: string; outcome: string; reason: string; via: string }>(shop.companyId, "SELECT kind, outcome, reason, via FROM audit ORDER BY audit_id");
  const close = (key = "close-1", input: unknown = goodClose) => door.propose(agent, "close_month", input, key, { conversationId: "c1" });
  const record = (key: string, input: object = {}, caller = agent) => door.propose(caller, "record_expense", { ...expense, ...input }, key, { conversationId: "c1" });
  const approve = async (proposalId: string, caller = reviewer) => door.decide(caller, proposalId, "approve", (await door.show(reviewer, proposalId))!.payloadHash);
  return { shop, fake, door, clock, agent, reviewer, audit, close, record, approve };
}

describe("who may do what", () => {
  it("DSOR-EXE-02: records a denial before answering", async () => {
    const { door, agent, audit } = await open();
    const out = await door.propose({ ...agent, memberId: "vic" }, "record_expense", expense, "k", { conversationId: "c1" });
    expect(out).toMatchObject({ status: "DENIED", code: "NOT_PERMITTED" });
    expect(await audit()).toMatchObject([{ kind: "decision", outcome: "DENY" }]);
  });

  it("re-checks the member in the database each time", async () => {
    const { door, agent, record } = await open();
    expect(await record("k", {}, { ...agent, memberId: "nobody" })).toMatchObject({ code: "NOT_PERMITTED" });
    expect(await door.read({ ...agent, memberId: "nobody" }, "list_transactions", async () => "secret")).toMatchObject({ status: "DENIED" });
  });

  it("DSOR-APR-05a: the agent can't approve, nor the person it acts for", async () => {
    const { door, agent, close, approve, audit } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    expect(await approve(proposalId, agent)).toMatchObject({ code: "AGENT_CANNOT_APPROVE" });
    expect(await approve(proposalId, { ...agent, via: "direct" })).toMatchObject({ code: "NOT_PERMITTED" });
    expect((await door.show(agent, proposalId))?.status).toBe("PENDING");
    expect((await audit()).filter((a) => a.outcome === "DENY")).toHaveLength(2);
  });

  it("DSOR-EXE-03b: does nothing when it can't write its records", async () => {
    const { shop, fake, agent } = await open();
    const door = new Door({ db: database("postgresql://app_worker@127.0.0.1:1/none"), ledgers: { fake }, rules: TEST_RULES, hasReceipt: async () => true, hasFile: async () => true, now: () => NOW, approvalMs: 1 });
    expect(await door.propose(agent, "record_expense", expense, "k", { conversationId: "c1" })).toMatchObject({ code: "EVIDENCE_STORE_UNAVAILABLE" });
    expect(await fake.listEntries({ ...agent, companyId: shop.companyId }, "2026-11")).toEqual([]);
  });

  it("DSOR-AUD-04a: the app can't change or delete the audit", async () => {
    const { shop, close } = await open();
    await close();
    for (const sql of ["UPDATE audit SET outcome = 'ALLOW'", "DELETE FROM audit", "TRUNCATE audit"]) await expect(rows(shop.companyId, sql)).rejects.toThrow(/permission denied/);
  });

  it("no company set, no rows", async () => {
    const { close } = await open();
    await close();
    expect(await rows("", "SELECT * FROM audit")).toEqual([]);
    expect(await rows("another-shop", "SELECT * FROM proposals")).toEqual([]);
  });
});

describe("closing a month", () => {
  it("waits for the reviewer, then posts and closes, with every stage recorded", async () => {
    const { door, agent, fake, close, approve, audit } = await open();
    const out = await close();
    expect(out).toMatchObject({ status: "PENDING", reviewerId: "rae" });
    if (!("proposalId" in out)) return;
    expect(await door.execute(agent, out.proposalId)).toMatchObject({ status: "DENIED", code: "NOT_APPROVED" });
    expect(await fake.listEntries(agent, "2026-11")).toEqual([]);
    expect(await approve(out.proposalId)).toMatchObject({ status: "APPROVED" });
    expect(await door.execute(agent, out.proposalId)).toMatchObject({ status: "COMMITTED" });
    expect(await fake.listEntries(agent, "2026-11")).toEqual(goodClose.entries);
    expect((await fake.statement(agent, "2026-11"))?.closed).toBe(true);
    expect((await audit()).map((a) => `${a.kind} ${a.outcome}`)).toEqual([
      "decision REQUIRE_APPROVAL", "decision DENY", "transition APPROVED", "decision ALLOW", "intent EXECUTING", "outcome COMMITTED",
    ]);
  });

  it("does the same on Postgres", async () => {
    const { shop, door, agent, close, approve } = await open({}, { adapter: "native-neon" });
    const { proposalId } = (await close()) as { proposalId: string };
    await approve(proposalId);
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "COMMITTED" });
    expect(await rows(shop.companyId, "SELECT amount FROM entries ORDER BY line_no")).toEqual([{ amount: "300.00" }, { amount: "80.00" }]);
  });

  it("spec 6: a rejected month posts nothing, and can be prepared again", async () => {
    const { door, agent, reviewer, fake, close } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    const { payloadHash } = (await door.show(reviewer, proposalId))!;
    expect(await door.decide(reviewer, proposalId, "reject", payloadHash, "The electricity bill is for October")).toMatchObject({ status: "REJECTED" });
    expect(await door.execute(agent, proposalId)).toMatchObject({ code: "NOT_APPROVED" });
    expect(await fake.listEntries(agent, "2026-11")).toEqual([]);
    expect(await close("close-2")).toMatchObject({ status: "PENDING" });
  });

  it("spec 13: a difference of 2.00 can't be sent for signature", async () => {
    const { close } = await open({ statement: { period: "2026-11", opening: "1000.00", closing: "1202.00", currency: "USD" } });
    expect(await close()).toMatchObject({ status: "DENIED", code: "NOT_RECONCILED", reason: expect.stringContaining("2.00") });
  });

  it.each([
    ["a line nobody mentions", { openLines: [] }, "LINE_MISSING"],
    ["a line that doesn't exist", { openLines: [{ bankId: "b3", why: "x" }, { bankId: "b9", why: "x" }] }, "UNKNOWN_LINE"],
    ["an entry that differs from its bank line", { entries: [goodClose.entries[0], { ...goodClose.entries[1], money: usd("81.00") }] }, "LINE_MISMATCH"],
    ["an entry on the wrong side of the bank", { entries: [goodClose.entries[0], { ...goodClose.entries[1], debit: "bank", credit: "electricity" }] }, "LINE_MISMATCH"],
    ["bank money with no bank line", { entries: [...goodClose.entries, { ...goodClose.entries[0], bankId: undefined }] }, "LINE_MISMATCH"],
    ["an entry in another month", { entries: [goodClose.entries[0], { ...goodClose.entries[1], date: "2026-10-31" }] }, "WRONG_PERIOD"],
    ["a month without a statement", { period: "2026-10" }, "NO_STATEMENT"],
    ["a company in the input", { companyId: "another-shop" }, "INVALID_INPUT"],
  ])("refuses %s", async (_name, change, code) => {
    const { close } = await open();
    expect(await close("k", { ...goodClose, ...change })).toMatchObject({ status: "DENIED", code });
  });

  it("spec 2: a returned payment is never a sale", async () => {
    const { close } = await open({ lines: [line("b1", "2026-11-10", "in", "300.00", "RETURNED", { isReversal: true }), ...demoShop().lines.slice(1)] });
    expect(await close()).toMatchObject({ code: "REFUND_AS_SALE" });
  });

  it("spec 4: a line in another currency can't be booked as the shop's own", async () => {
    const { close } = await open({ lines: [line("b1", "2026-11-10", "in", "300.00", "INV-104", { money: { amount: "300.00", currency: "EUR" } }), ...demoShop().lines.slice(1)] });
    expect(await close()).toMatchObject({ code: "CURRENCY" });
  });

  it("DSOR-EXC-01: one close of a month in flight at a time", async () => {
    const { close } = await open();
    const both = await Promise.all([close("a"), close("b")]);
    expect(both.map((o) => ("code" in o ? o.code : o.status)).sort()).toEqual(["CONFLICT", "PENDING"]);
  });
});

describe("approvals", () => {
  it("DSOR-APR-04a, spec 14: a late approval is refused and recorded", async () => {
    const { door, agent, clock, close, approve, audit } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    clock.now += 60_001;
    expect(await approve(proposalId)).toMatchObject({ code: "EXPIRED" });
    expect((await door.show(agent, proposalId))?.status).toBe("EXPIRED");
    expect((await audit()).at(-1)).toMatchObject({ outcome: "DENY", reason: expect.stringContaining("EXPIRED") });
  });

  it("an approval that expires before the posting is void", async () => {
    const { door, agent, clock, close, approve } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    await approve(proposalId);
    clock.now += 60_001;
    expect(await door.execute(agent, proposalId)).toMatchObject({ code: "EXPIRED" });
  });

  it("DSOR-APR-01c: a decision is made once", async () => {
    const { door, reviewer, close, approve } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    const { payloadHash } = (await door.show(reviewer, proposalId))!;
    await approve(proposalId);
    expect(await door.decide(reviewer, proposalId, "reject", payloadHash)).toMatchObject({ code: "ALREADY_DECIDED" });
    expect((await door.show(reviewer, proposalId))?.status).toBe("APPROVED");
  });

  it("DSOR-APR-09: approves only what was shown", async () => {
    const { door, reviewer, close } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    expect(await door.decide(reviewer, proposalId, "approve", "another hash")).toMatchObject({ code: "APPROVAL_MISMATCH" });
  });

  it("DSOR-APR-03a, 03c: checks again before posting, and stops if the books moved", async () => {
    const { door, agent, fake, close, approve } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    await approve(proposalId);
    await fake.addBankLines(agent, "2026-11", [line("b5", "2026-11-29", "out", "5.00", "LATE")]);
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "INVALIDATED" });
    expect(await fake.listEntries(agent, "2026-11")).toEqual([]);
  });

  it("an approval lapses if the reviewer has left", async () => {
    const { shop, door, agent, close, approve } = await open();
    const { proposalId } = (await close()) as { proposalId: string };
    await approve(proposalId);
    const { env } = await import("cloudflare:workers");
    await database(env.OWNER_URL).tx(shop.companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'rae'"));
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "INVALIDATED" });
  });
});

describe("one action, once", () => {
  it("DSOR-IDM: the same key gives the same answer, and another payload is refused", async () => {
    const { door, agent, fake, record } = await open();
    const first = (await record("k")) as { proposalId: string };
    await door.execute(agent, first.proposalId);
    expect(await record("k")).toMatchObject({ status: "COMMITTED", proposalId: first.proposalId });
    await door.execute(agent, first.proposalId);
    expect(await fake.listEntries(agent, "2026-11")).toHaveLength(1);
    expect(await record("k", { money: usd("61.00") })).toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
  });

  it("spec 16: a timeout is reported as unknown, retried by nobody, and settled by a person", async () => {
    const { door, agent, reviewer, fake, record } = await open();
    const { proposalId } = (await record("k")) as { proposalId: string };
    fake.nextPost = "lost_before_posting";
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "OUTCOME_UNKNOWN" });
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "OUTCOME_UNKNOWN" });
    expect(fake.posts).toBe(1);
    expect(await door.settle(agent, proposalId, "not_posted")).toMatchObject({ status: "DENIED" });
    expect(await door.settle(reviewer, proposalId, "not_posted")).toMatchObject({ status: "FAILED" });
  });

  it("DSOR-EXE-04b: an answer lost after posting is found by its key", async () => {
    const { door, agent, fake, record } = await open();
    const { proposalId } = (await record("k")) as { proposalId: string };
    fake.nextPost = "lost_after_posting";
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "OUTCOME_UNKNOWN" });
    expect(await door.execute(agent, proposalId)).toMatchObject({ status: "COMMITTED" });
    expect(fake.posts).toBe(1);
  });
});

describe("recording an expense", () => {
  it("records a small one on the owner's word, by a named rule, and keeps the receipt", async () => {
    const { shop, door, agent, fake, record } = await open();
    const out = await record("k");
    expect(out).toMatchObject({ status: "APPROVED" });
    if (!("proposalId" in out)) return;
    expect(await door.execute(agent, out.proposalId)).toMatchObject({ status: "COMMITTED" });
    expect(await fake.listEntries(agent, "2026-11")).toMatchObject([{ debit: "supplies", credit: "in-transit", money: usd("60.00") }]);
    expect(await fake.findReceipt(agent, { sha256: HASH, supplier: "x", date: "2026-01-01", money: usd("1.00") })).toBe("same_file");
    const [decision] = await rows<{ controls: unknown }>(shop.companyId, "SELECT controls FROM audit WHERE outcome = 'ALLOW' LIMIT 1");
    expect(decision?.controls).toMatchObject([{ document: "test/expense-limit.md", version: "test-v1" }, { document: "test/supplies.md", version: "test-v1" }]);
  });

  it.each([
    ["is over the limit", { money: usd("100.01") }, {}, "limit"],
    ["fits no category rule", { what: "a mystery" }, {}, "category"],
    ["has no approved rules at all", {}, { rules: [] }, "limit"],
  ])("waits for the reviewer when it %s", async (_name, input, options, why) => {
    const { record } = await open({}, options);
    expect(await record("k", input)).toMatchObject({ status: "PENDING", reason: expect.stringContaining(why) });
  });

  it("records exactly the limit without waiting", async () => {
    const { record } = await open();
    expect(await record("k", { money: usd("100.00") })).toMatchObject({ status: "APPROVED" });
  });

  it.each([
    ["the same file", { supplier: "Another reading of it" }],
    ["the same supplier, date and amount", { receiptId: "b".repeat(64) }],
  ])("spec 10: flags %s as a possible duplicate", async (_name, second) => {
    const { door, agent, record } = await open();
    await door.execute(agent, ((await record("k1")) as { proposalId: string }).proposalId);
    expect(await record("k2", second)).toMatchObject({ status: "PENDING", reason: expect.stringContaining("duplicate") });
  });

  it("spec 10: two copies sent together can't both slip through", async () => {
    const { door, agent, record } = await open();
    const both = (await Promise.all([record("k1"), record("k2")])) as { proposalId: string }[];
    const results = [await door.execute(agent, both[0]!.proposalId), await door.execute(agent, both[1]!.proposalId)];
    expect(results.map((r) => r.status).sort()).toEqual(["COMMITTED", "INVALIDATED"]);
  });

  it("spec 15: a receipt for a closed month becomes a new entry today, after approval", async () => {
    const { door, agent, fake, record, approve } = await open();
    await fake.closePeriod(agent, "2026-11");
    const out = await record("k");
    expect(out).toMatchObject({ status: "PENDING", reason: expect.stringContaining("closed") });
    if (!("proposalId" in out)) return;
    await approve(out.proposalId);
    expect(await door.execute(agent, out.proposalId)).toMatchObject({ status: "COMMITTED" });
    expect(await fake.listEntries(agent, "2026-11")).toEqual([]);
    expect(await fake.listEntries(agent, "2026-12")).toMatchObject([{ date: "2026-12-01" }]);
  });

  it.each([
    ["another currency", { money: { amount: "60.00", currency: "EUR" } }, "CURRENCY"],
    ["a date in the future", { date: "2026-12-05" }, "FUTURE_DATE"],
    ["an inexact amount", { money: usd("60") }, "INVALID_INPUT"],
    ["zero", { money: usd("0.00") }, "INVALID_INPUT"],
    ["an inexact tax", { tax: "6" }, "INVALID_INPUT"],
    ["tax above the total", { tax: "61.00" }, "INVALID_INPUT"],
  ])("refuses %s", async (_name, input, code) => {
    const { record } = await open();
    expect(await record("k", input)).toMatchObject({ status: "DENIED", code });
  });
});
