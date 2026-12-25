// Why: each item of sprint 1 in docs/debt-plan.md, as a test that failed before the fix.
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { monthReport } from "../../src/books.ts";
import { releaseHeld, sendWaiting } from "../../src/channels/send.ts";
import { startClose } from "../../src/closing/start.ts";
import { database, type Db } from "../../src/db.ts";
import { Door } from "../../src/dsor/door.ts";
import { NativeNeonLedger } from "../../src/dsor/native-neon.ts";
import type { Caller } from "../../src/dsor/port.ts";
import { mail } from "../../src/email.ts";
import { onSchedule, type Work } from "../../src/events.ts";
import { eventually } from "../people.ts";
import { appDb, demoShop, line, rows, seed, TEST_RULES, usd } from "../seed.ts";

afterEach(() => vi.restoreAllMocks());
const olive = (companyId: string): Caller => ({ companyId, memberId: "olive", via: "agent" });

/** The real database, counting each connection and each statement. */
function counted() {
  const seen = { connections: 0, statements: 0 };
  const db: Db = { tx: (companyId, work) => ((seen.connections += 1), appDb().tx(companyId, (q) => work((sql, values) => ((seen.statements += 1), q(sql, values))))) };
  return { db, seen };
}
const doorOn = (db: Db) => new Door({ db, ledgers: { "native-neon": new NativeNeonLedger(db) }, rules: TEST_RULES, hasReceipt: async () => true, hasFile: async () => true, now: Date.now, approvalMs: 60_000 });
const many = (n: number, period = "2026-11") => Array.from({ length: n }, (_, i) => line(`many-${i}`, `${period}-15`, "out", `${i + 1}.00`, `CARD ${i}`));

describe("D1: a message that can't be delivered", () => {
  const leave = (companyId: string, id: string, to: string) => database(env.OWNER_URL).tx(companyId, (q) => q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ($1, $2, $3, 'question', 'x', 'Hello')", [companyId, id, to]));
  const later = (companyId: string) => database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE outbox SET claimed_at = claimed_at - interval '3 minutes', next_try_at = next_try_at - interval '3 minutes' WHERE company_id = $1", [companyId]));

  async function twoPeople() {
    const { companyId } = await seed(demoShop());
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE members SET email = member_id || '@example.com' WHERE company_id = $1", [companyId]));
    const tried: string[] = [];
    vi.spyOn(mail, "send").mockImplementation(async (_env, letter) => {
      tried.push(letter.to);
      if (letter.to === "olive@example.com") throw new Error("mailbox full");
    });
    return { companyId, tried };
  }

  it("doesn't stand in the way of other people's messages", async () => {
    const { companyId, tried } = await twoPeople();
    for (let i = 0; i < 25; i += 1) await leave(companyId, `a-${String(i).padStart(2, "0")}`, "olive");
    await leave(companyId, "z", "rae");
    await sendWaiting(env, companyId);
    expect(tried).toHaveLength(20); // one turn takes twenty
    await later(companyId);
    await sendWaiting(env, companyId);
    expect(tried).toContain("rae@example.com");
  });

  it("is tried again less and less often, and never given up", async () => {
    const { companyId, tried } = await twoPeople();
    await leave(companyId, "a", "olive");
    for (let round = 0; round < 6; round += 1) {
      await sendWaiting(env, companyId);
      await later(companyId);
    }
    expect(tried.length).toBeGreaterThan(1);
    expect(tried.length).toBeLessThan(5);
    expect(await rows(companyId, "SELECT sent_at FROM outbox WHERE message_id = 'a'")).toEqual([{ sent_at: null }]);
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE outbox SET next_try_at = now() + interval '5 hours' WHERE company_id = $1", [companyId]));
    const before = tried.length;
    await sendWaiting(env, companyId);
    expect(tried.length).toBe(before);
    await database(env.DATABASE_URL).tx(companyId, (q) => releaseHeld(q, "olive")); // they wrote to us: now is a good time
    await sendWaiting(env, companyId);
    expect(tried.length).toBe(before + 1);
  });
});

describe("D2 and D3: a busy month", () => {
  it("takes 300 bank lines from the feed without a connection for each", async () => {
    const { companyId } = await seed(demoShop());
    const { db, seen } = counted();
    expect(await doorOn(db).receiveLines(companyId, "2026-11", many(300), "e1")).toEqual({ status: "OK", value: 300 });
    expect(await doorOn(db).receiveLines(companyId, "2026-11", many(301), "e2")).toEqual({ status: "OK", value: 1 });
    expect(seen.connections).toBeLessThan(12);
  });

  it("posts 300 entries without a trip to the database for each", async () => {
    const { companyId } = await seed(demoShop("native-neon", { lines: many(300) }));
    const { db, seen } = counted();
    const entries = many(300).map((l) => ({ date: l.date, debit: "supplies", credit: "bank", money: l.money, description: "Card", bankId: l.bankId }));
    const ledger = new NativeNeonLedger(db);
    await ledger.postEntries(olive(companyId), "2026-11", entries, "k");
    expect(seen.statements).toBeLessThan(6);
    expect(await ledger.listEntries(olive(companyId), "2026-11")).toEqual(entries);
  });
});

it("D4: a month's report reads the month once, so that its parts agree", async () => {
  const { companyId } = await seed(demoShop());
  const { db, seen } = counted();
  await new NativeNeonLedger(db).postEntries(olive(companyId), "2026-11", [{ date: "2026-11-02", debit: "supplies", credit: "cash", money: usd("5.00"), description: "Cloths" }], "k");
  seen.connections = 0;
  const report = await monthReport("2026-11", { ledger: new NativeNeonLedger(db), caller: olive(companyId), role: "owner", currency: "USD", today: "2026-12-01" });
  expect(report).toMatchObject({ spending: "5.00", cashInBank: "1200.00" });
  expect(seen.connections).toBeLessThanOrEqual(4);
});

it("D5: the ten-minute sweep hands each shop to the queue, and does no shop's work itself", async () => {
  const mine = [await seed(demoShop()), await seed(demoShop())].map((s) => s.companyId);
  const sent: Work[] = [];
  const queue = { send: async () => { throw new Error("one at a time"); }, sendBatch: async (all: Iterable<{ body: Work }>) => void sent.push(...[...all].map((m) => m.body)) };
  await onSchedule({ ...env, EVENTS: queue as unknown as Queue<Work> }, "*/10 * * * *", new Date());
  expect(sent.filter((w) => w.kind === "sweep" && mine.includes(w.companyId))).toHaveLength(2);
});

it("D6: a month too large for one close is said at the start, before the owner is asked anything", async () => {
  const { companyId } = await seed(demoShop("native-neon", { lines: many(501) }));
  await startClose(env, olive(companyId), "2026-11");
  const [m] = await eventually(() => rows<{ status: string }>(companyId, "SELECT status FROM matters"), ([r]) => r?.status === "needs_person");
  expect(m).toMatchObject({ status: "needs_person" });
  expect(await rows(companyId, "SELECT 1 FROM questions")).toEqual([]);
  expect((await rows<{ why: string }>(companyId, "SELECT why FROM jobs"))[0]!.why).toMatch(/501 .*500/);
});
