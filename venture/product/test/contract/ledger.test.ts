// Why: every adapter must behave the same, so the same tests run against each.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { FakeLedger } from "../../src/dsor/fake.ts";
import { NativeNeonLedger } from "../../src/dsor/native-neon.ts";
import { CONNECTOR, QuickBooksLedger } from "../../src/dsor/quickbooks/ledger.ts";
import type { Caller, LedgerPort } from "../../src/dsor/port.ts";
import { theirs } from "../quickbooks/stand-in.ts";
import { appDb, demoShop, line, seed, type Shop, usd } from "../seed.ts";

const as = (shop: Shop): Caller => ({ companyId: shop.companyId, memberId: "olive", via: "agent" });
const entry = { date: "2026-11-14", debit: "electricity", credit: "bank", money: usd("80.00"), description: "Electricity", bankId: "b2" };

const adapters: [string, (...shops: Shop[]) => Promise<LedgerPort>][] = [
  ["native-neon", async (...shops) => (await Promise.all(shops.map(seed)), new NativeNeonLedger(appDb()))],
  // Against a stand-in, not their sandbox: test/quickbooks/stand-in.ts says what that is worth.
  ["quickbooks-online", async (...shops) => { for (const s of shops) { await seed(s); await theirs(s); } return new QuickBooksLedger(appDb(), env); }],
  ["fake", async (...shops) => new FakeLedger(shops)],
];

/** What an adapter declares that it can't do. Everything else must pass. */
const cannot = (name: string, gap: string) => name === "quickbooks-online" && gap in CONNECTOR.gaps;

describe.each(adapters)("the %s adapter", (name, open) => {
  it("reads back exact amounts", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    expect(await ledger.listTransactions(as(shop), "2026-11")).toEqual(shop.lines);
    expect(await ledger.listOpenDocuments(as(shop))).toEqual(shop.documents);
    expect(await ledger.statement(as(shop), "2026-11")).toEqual({ opening: "1000.00", closing: "1200.00", currency: "USD", closed: false });
    expect(await ledger.statement(as(shop), "2026-10")).toBeNull();
    expect((await ledger.listAccounts(as(shop))).map((a) => a.code).sort()).toEqual(shop.accounts.map((a) => a.code).sort());
  });

  it("spec 1: keeps a bank line sent twice once, and two real payments that look alike", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    const twin = line("b4", "2026-11-20", "out", "20.00", "CARD 4411");
    expect(await ledger.addBankLines(as(shop), "2026-11", [twin, twin])).toBe(1);
    expect(await ledger.addBankLines(as(shop), "2026-11", [twin])).toBe(0);
    expect((await ledger.listTransactions(as(shop), "2026-11")).filter((l) => l.money.amount === "20.00")).toHaveLength(2);
  });

  it("posts one key once, also when both calls arrive together", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    expect(await ledger.wasPosted(as(shop), "k1")).toBe(false);
    await Promise.all([1, 2].map(() => ledger.postEntries(as(shop), "2026-11", [entry], "k1")));
    expect(await ledger.listEntries(as(shop), "2026-11")).toEqual([entry]);
    expect(await ledger.wasPosted(as(shop), "k1")).toBe(true);
  });

  it("lists booked entries with an ID each, and the supplier when there is a receipt", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    const second = { date: "2026-11-15", debit: "supplies", credit: "cash", money: usd("3.10"), description: "Cloths" };
    await ledger.postEntries(as(shop), "2026-11", [entry], "k1");
    await ledger.postEntries(as(shop), "2026-11", [second], "k2", { sha256: "aa", supplier: "Corner Shop", date: "2026-11-15", money: usd("3.10") });
    expect(await ledger.listBooked(as(shop), "2026-11")).toEqual([{ ...entry, id: "k1:0" }, { ...second, id: "k2:0", supplier: "Corner Shop" }]);
    expect(await ledger.listEntries(as(shop), "2026-11")).toEqual([entry, second]);
    expect(await ledger.listBooked(as(shop), "2026-10")).toEqual([]);
  });

  it("posts all or nothing, and books a bank line once", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    await expect(ledger.postEntries(as(shop), "2026-11", [entry, { ...entry, bankId: "b3", debit: "no-such-account" }], "k1")).rejects.toMatchObject({ code: "UNKNOWN_ACCOUNT" });
    expect(await ledger.listEntries(as(shop), "2026-11")).toEqual([]);
    expect(await ledger.wasPosted(as(shop), "k1")).toBe(false);
    await ledger.postEntries(as(shop), "2026-11", [entry], "k2");
    await expect(ledger.postEntries(as(shop), "2026-11", [entry], "k3")).rejects.toMatchObject({ code: "ALREADY_BOOKED" });
  });

  it("settles a document once, and stops listing it", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    const paid = { date: "2026-11-10", debit: "bank", credit: "sales", money: usd("300.00"), description: "INV-104", bankId: "b1", documentId: "doc-104" };
    await ledger.postEntries(as(shop), "2026-11", [paid], "k1");
    expect(await ledger.listOpenDocuments(as(shop))).toEqual([]);
    await expect(ledger.postEntries(as(shop), "2026-11", [{ ...paid, bankId: "b2" }], "k2")).rejects.toMatchObject({ code: "ALREADY_BOOKED" });
  });

  it("spec 10: records one receipt once, even when two arrive together, unless a person approved a second", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    const cash = { date: "2026-11-14", debit: "supplies", credit: "cash", money: usd("80.00"), description: "Cloths" };
    const receipt = { sha256: "aa", supplier: "Corner Shop", date: "2026-11-14", money: usd("80.00") };
    const both = await Promise.allSettled(["k1", "k2"].map((k) => ledger.postEntries(as(shop), "2026-11", [cash], k, receipt)));
    expect(both.map((b) => b.status).sort()).toEqual(["fulfilled", "rejected"]);
    await ledger.postEntries(as(shop), "2026-11", [cash], "k3", { ...receipt, repeatApproved: true });
    expect(await ledger.listEntries(as(shop), "2026-11")).toHaveLength(2);
  });

  it.skipIf(cannot(name, "import_accounts_and_documents"))("brings a shop's records in once, all or nothing", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    const records = {
      statement: { opening: "1200.00", closing: "1150.50" }, currency: "USD", lines: [line("d1", "2026-12-02", "out", "49.50", "MILL", { isReversal: true })],
      accounts: [{ code: "wages", name: "Wages", kind: "expense" as const, ownerOnly: true }],
      documents: [{ id: "bill-9", number: "9", kind: "bill" as const, open: usd("49.50"), expectedDate: "2026-12-01", account: "wages" }],
    };
    await Promise.all([1, 2].map(() => ledger.importRecords(as(shop), "2026-12", records, "i1")));
    expect(await ledger.wasPosted(as(shop), "i1")).toBe(true);
    expect(await ledger.listTransactions(as(shop), "2026-12")).toEqual(records.lines);
    expect(await ledger.statement(as(shop), "2026-12")).toEqual({ ...records.statement, currency: "USD", closed: false });
    expect((await ledger.listAccounts(as(shop))).find((a) => a.code === "wages")).toEqual(records.accounts[0]);
    expect(await ledger.listOpenDocuments(as(shop))).toContainEqual(records.documents[0]);
    // The month is new here, and the account isn't. So the month mustn't come in either.
    await expect(ledger.importRecords(as(shop), "2027-01", { ...records, lines: [], documents: [] }, "i2")).rejects.toMatchObject({ code: "ALREADY_THERE" });
    expect([await ledger.statement(as(shop), "2027-01"), await ledger.wasPosted(as(shop), "i2")]).toEqual([null, false]);
  });

  it("takes an entry back once", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    await ledger.postEntries(as(shop), "2026-11", [entry], "k1");
    const { bankId: _, ...rest } = entry;
    const back = { ...rest, debit: entry.credit, credit: entry.debit, undoes: "k1:0" };
    await ledger.postEntries(as(shop), "2026-11", [back], "k2");
    expect(await ledger.listEntries(as(shop), "2026-11")).toEqual([entry, back]);
    await expect(ledger.postEntries(as(shop), "2026-11", [back], "k3")).rejects.toMatchObject({ code: "ALREADY_BOOKED" });
  });

  it("spec 15: refuses an entry in a closed month", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    await ledger.closePeriod(as(shop), "2026-11");
    await ledger.closePeriod(as(shop), "2026-11"); // closing twice is one close
    expect((await ledger.statement(as(shop), "2026-11"))?.closed).toBe(true);
    await expect(ledger.postEntries(as(shop), "2026-11", [entry], "k1")).rejects.toMatchObject({ code: "PERIOD_CLOSED" });
  });

  it("finds a receipt by its file, or by supplier, date and amount", async () => {
    const shop = demoShop();
    const ledger = await open(shop);
    const receipt = { sha256: "aa", supplier: "Corner Shop", date: "2026-11-14", money: usd("80.00") };
    expect(await ledger.findReceipt(as(shop), receipt)).toBeNull();
    await ledger.postEntries(as(shop), "2026-11", [entry], "k1", receipt);
    expect(await ledger.findReceipt(as(shop), { ...receipt, supplier: "Other" })).toBe("same_file");
    expect(await ledger.findReceipt(as(shop), { ...receipt, sha256: "bb", supplier: "corner shop " })).toBe("same_details");
    expect(await ledger.findReceipt(as(shop), { ...receipt, sha256: "bb", money: usd("80.01") })).toBeNull();
  });

  it("DSOR cross-tenant: one shop never reads, posts into or closes another's books", async () => {
    const [mine, theirs] = [demoShop(), demoShop()];
    theirs.lines = [line("t1", "2026-11-02", "out", "77.77", "THEIRS")];
    const ledger = await open(mine, theirs);
    await ledger.postEntries(as(theirs), "2026-11", [{ ...entry, bankId: "t1", money: usd("77.77") }], "same-key", { sha256: "aa", supplier: "S", date: "2026-11-02", money: usd("77.77") });
    await ledger.closePeriod(as(theirs), "2026-11");

    expect(JSON.stringify(await ledger.listTransactions(as(mine), "2026-11"))).not.toContain("77.77");
    expect(await ledger.listEntries(as(mine), "2026-11")).toEqual([]);
    expect(await ledger.wasPosted(as(mine), "same-key")).toBe(false);
    expect(await ledger.findReceipt(as(mine), { sha256: "aa", supplier: "S", date: "2026-11-02", money: usd("77.77") })).toBeNull();
    expect((await ledger.statement(as(mine), "2026-11"))?.closed).toBe(false);
    await ledger.postEntries(as(mine), "2026-11", [entry], "same-key"); // their key doesn't block ours
    expect(await ledger.listEntries(as(theirs), "2026-11")).toHaveLength(1);
  });
});
