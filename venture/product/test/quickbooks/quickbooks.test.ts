// Why: a shop's books that stay in QuickBooks. What must hold: never posted twice, never into another's books, never a
// guess about what is there, and no tool that knows the difference. The other side is a stand-in: stand-in.ts
import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { answerQuestion, startClose } from "../../src/closing/start.ts";
import { database } from "../../src/db.ts";
import { moveBooks } from "../../src/dsor/move.ts";
import { QuickBooksLedger } from "../../src/dsor/quickbooks/ledger.ts";
import type { Caller } from "../../src/dsor/port.ts";
import { signLink } from "../../src/links.ts";
import { keepTokens } from "../../src/platform/connections.ts";
import { connect } from "../mcp/connect.ts";
import { as, cookieFor, eventually } from "../people.ts";
import { resetPlan } from "../script.ts";
import { appDb, demoShop, rows, seed, usd } from "../seed.ts";
import { at, calls, codeFor, theirs, trouble } from "./stand-in.ts";

const NOV = "2026-11";
const caller = (companyId: string): Caller => ({ companyId, memberId: "olive", via: "agent" });
const books = () => new QuickBooksLedger(appDb(), env);
const entry = { date: "2026-11-14", debit: "electricity", credit: "bank", money: usd("80.00"), description: "Electricity", bankId: "b2" };
const open = async () => { const shop = await seed(demoShop("quickbooks-online")); return { shop, companyId: shop.companyId, realm: await theirs(shop) }; };
beforeEach(() => { trouble.posts = []; trouble.expired = false; calls.length = 0; });

describe("writing there", () => {
  it("an answer that is lost is looked up by its key, and posting it again makes no second one", async () => {
    const { companyId, realm } = await open();
    trouble.posts = ["after"];
    await expect(books().postEntries(caller(companyId), NOV, [entry], "k1")).rejects.toThrow("timeout");
    expect(await books().wasPosted(caller(companyId), "k1")).toBe(true);
    await books().postEntries(caller(companyId), NOV, [entry], "k1");
    expect(at(realm).rows.JournalEntry).toHaveLength(1);
  });

  it("one that never arrived is not in the books, isn't sent again, and holds its bank line until a person looks", async () => {
    const { companyId, realm } = await open();
    trouble.posts = ["before"];
    await expect(books().postEntries(caller(companyId), NOV, [entry], "k1")).rejects.toThrow("timeout");
    expect(await books().wasPosted(caller(companyId), "k1")).toBe(false);
    expect(calls.filter((c) => c.path === "journalentry")).toHaveLength(1);
    await expect(books().postEntries(caller(companyId), NOV, [entry], "k2")).rejects.toMatchObject({ code: "ALREADY_BOOKED" });
    expect(at(realm).rows.JournalEntry).toEqual([]);
  });

  it("a plain no changes nothing and gives everything back, and their words go nowhere", async () => {
    const { companyId } = await open();
    const receipt = { sha256: "aa", supplier: "S", date: "2026-11-14", money: usd("80.00") };
    trouble.posts = ["refuse"];
    await expect(books().postEntries(caller(companyId), NOV, [entry], "k1", receipt)).rejects.toMatchObject({ code: "NOT_ACCEPTED", message: expect.not.stringContaining("customer") });
    expect(await books().wasPosted(caller(companyId), "k1")).toBe(false);
    await books().postEntries(caller(companyId), NOV, [entry], "k2", receipt);
    expect(await books().listEntries(caller(companyId), NOV)).toEqual([entry]);
  });

  it("waits when they are busy, and gets new tokens once when ours are too old", async () => {
    const { companyId, realm } = await open();
    trouble.posts = ["busy", "busy"]; trouble.expired = true;
    await books().postEntries(caller(companyId), NOV, [entry], "k1");
    expect(at(realm).rows.JournalEntry).toHaveLength(1);
    expect(calls.filter((c) => c.method === "TOKENS")).toHaveLength(1);
    calls.length = 0; trouble.expired = true; // four at once, and one refresh token that works once
    await Promise.all([1, 2, 3, 4].map(() => books().listAccounts(caller(companyId))));
    expect(calls.filter((c) => c.method === "TOKENS")).toHaveLength(1);
  });

  it("reads again just before it writes: an invoice paid, an account closed or a month closed there stops it", async () => {
    const { companyId, realm } = await open();
    const paid = { ...entry, debit: "bank", credit: "sales", money: usd("300.00"), bankId: "b1", documentId: "doc-104" };
    at(realm).rows.Invoice![0]!.Balance = 0;
    await expect(books().postEntries(caller(companyId), NOV, [paid], "k1")).rejects.toMatchObject({ code: "ALREADY_BOOKED" });
    at(realm).rows.Account!.find((a) => a.Id === "electricity")!.Active = false;
    await expect(books().postEntries(caller(companyId), NOV, [entry], "k2")).rejects.toMatchObject({ code: "UNKNOWN_ACCOUNT" });
    at(realm).rows.Account!.find((a) => a.Id === "electricity")!.Active = true;
    at(realm).rows.Preferences![0]!.AccountingInfoPrefs.BookCloseDate = "2026-11-30";
    await expect(books().postEntries(caller(companyId), NOV, [entry], "k3")).rejects.toMatchObject({ code: "PERIOD_CLOSED" });
    expect(calls.filter((c) => c.method === "POST" && c.path === "journalentry")).toEqual([]);
  });
});

describe("reading there", () => {
  const line = (side: string, account: string, Amount: number, party = "", Description = "") => ({ Amount, Description, party, JournalEntryLineDetail: { PostingType: side, AccountRef: { value: account } } });
  it("counts what others made there, split over accounts, beside our own", async () => {
    const { companyId, realm } = await open();
    await books().postEntries(caller(companyId), NOV, [entry], "k1");
    at(realm).rows.Other!.push({ Id: "501", type: "Expense", TxnDate: "2026-11-05", Line: [line("Credit", "bank", 70, "Corner Shop"), line("Debit", "supplies", 45.5, "Corner Shop", "Bags"), line("Debit", "electricity", 24.5)] },
      { Id: "502", type: "Expense", TxnDate: "2026-12-05", Line: [line("Credit", "bank", 9), line("Debit", "supplies", 9)] });
    expect(await books().listBooked(caller(companyId), NOV)).toEqual([
      { ...entry, id: "k1:0" },
      { id: "quickbooks-501:0", date: "2026-11-05", debit: "supplies", credit: "bank", money: usd("45.50"), description: "Corner Shop: Bags" },
      { id: "quickbooks-501:1", date: "2026-11-05", debit: "electricity", credit: "bank", money: usd("24.50"), description: "Corner Shop" },
    ]);
  });
  it("shows an entry of ours as it is now when the accountant changed it there", async () => {
    const { companyId, realm } = await open();
    await books().postEntries(caller(companyId), NOV, [entry], "k1");
    for (const l of at(realm).rows.JournalEntry![0]!.Line) { l.Amount = 81; l.Description = "Corrected"; }
    expect(await books().listBooked(caller(companyId), NOV)).toMatchObject([{ id: "", money: usd("81.00"), description: "Corrected" }].map(({ id: _, ...x }) => x));
  });
  it("says nothing rather than half: a journal it can't read is an error", async () => {
    const { companyId, realm } = await open();
    at(realm).rows.Other!.push({ Id: "501", type: "Expense", TxnDate: "2026-11-05", Line: [line("Credit", "bank", 70), line("Debit", "supplies", 45.5)] });
    await expect(books().listBooked(caller(companyId), NOV)).rejects.toThrow("can't read");
  });
});

it("a whole month: the same tools and the same close, and the entries end up there", async () => {
  const { companyId, realm } = await open();
  resetPlan([]);
  const olive = { companyId, memberId: "olive", via: "agent" as const };
  await startClose(env, olive, NOV);
  const status = async (want: string) => expect(await eventually(async () => (await rows<{ status: string }>(companyId, "SELECT status FROM matters"))[0]?.status, (s) => s === want)).toBe(want);
  await status("waiting_owner");
  for (const { question_id } of await rows<{ question_id: string }>(companyId, "SELECT question_id FROM questions")) await answerQuestion(env, olive, question_id, "cleaning supplies");
  await status("waiting_review");
  const [p] = await rows<{ proposal_id: string; payload_hash: string; expires_at: Date }>(companyId, "SELECT * FROM proposals");
  const token = await signLink(env.LINK_SECRET, { companyId, proposalId: p!.proposal_id, memberId: "rae", expiresAt: p!.expires_at.getTime() });
  await exports.default.fetch(`https://closebook.test/approve/${token}`, { method: "POST", redirect: "manual", headers: { cookie: await cookieFor(companyId, "rae") }, body: new URLSearchParams({ decision: "approve", payloadHash: p!.payload_hash, note: "" }) });
  await status("closed");
  const [posted, ...more] = at(realm).rows.JournalEntry!;
  expect([more, posted!.Line.length]).toEqual([[], 6]);
  expect(posted!.Line.find((l: { JournalEntryLineDetail: { AccountRef: { value: string } } }) => l.JournalEntryLineDetail.AccountRef.value === "sales").JournalEntryLineDetail.Entity).toEqual({ Type: "Customer", EntityRef: { value: "7" } });
  expect(await rows(companyId, "SELECT 1 FROM entries")).toEqual([]); // nothing of it in ours
  const spent = await (await connect(companyId, "olive")).call("find_double_payments", { period: NOV });
  expect(spent.data).toMatchObject({ looked: 2 });
  expect((await rows(companyId, "SELECT outcome FROM audit WHERE outcome = 'COMMITTED'")).length).toBe(1); // the audit is ours, wherever the books are
});

describe("one shop's connection", () => {
  it("reaches only its own books, and one QuickBooks company can't be two shops'", async () => {
    const [a, b] = [await open(), await open()];
    await books().postEntries(caller(a.companyId), NOV, [entry], "same-key");
    expect(await books().wasPosted(caller(b.companyId), "same-key")).toBe(false);
    expect(new Set(calls.filter((c) => c.path === "journalentry").map((c) => c.realm))).toEqual(new Set([a.realm]));
    expect(await keepTokens(env, b.companyId, "olive", "quickbooks", { account: a.realm, access: "x", refresh: "y", until: 0 })).toBe(false);
    // A row copied from one shop to another can't be opened there.
    await database(env.OWNER_URL).tx(b.companyId, async (q) => { await q("UPDATE connections SET sealed = $2 WHERE company_id = $1", [b.companyId, await sealed(a.companyId)]); });
    await expect(books().listAccounts(caller(b.companyId))).rejects.toThrow();
  });
  const sealed = async (companyId: string) => (await rows<{ sealed: string }>(companyId, "SELECT sealed FROM connections"))[0]!.sealed;

  it("an owner makes it through their own sign-in there, and nobody else can finish it", async () => {
    const [mine, other] = [(await seed(demoShop())).companyId, await open()];
    const realm = await theirs(demoShop("native-neon", { companyId: other.companyId })); // a new company at QuickBooks
    await database(env.OWNER_URL).tx(other.companyId, (q) => q("DELETE FROM connections WHERE company_id = $1", [other.companyId]));
    const olive = await as(mine, "olive");
    const state = new URL((/href="(https:\/\/appcenter[^"]+)"/.exec(await (await olive.form("/quickbooks", { do: "begin" })).text())![1]!).replaceAll("&amp;", "&")).searchParams.get("state")!;
    const back = (s: string) => `/quickbooks/back?${new URLSearchParams({ state: s, code: codeFor(realm), realmId: realm })}`;
    expect((await (await as(other.companyId, "olive")).get(back(state))).status).toBe(400);
    expect((await olive.get(back(`${state}x`))).status).toBe(400);
    expect((await (await as(mine, "vic")).get(back(state))).status).toBe(403);
    expect((await olive.get(back(state))).status).toBe(303);
    expect((await books().listAccounts(caller(mine))).length).toBeGreaterThan(0);
    expect(await sealed(mine)).not.toContain(at(realm).refresh);
    await olive.form("/quickbooks", { do: "end" });
    expect(calls.some((c) => c.method === "REVOKE")).toBe(true);
    await expect(books().listAccounts(caller(mine))).rejects.toThrow("isn't connected");
  });

  it("which system holds the books is a setting that a person changes between two months", async () => {
    const shop = await seed(demoShop());
    const move = (to: string) => database(env.OWNER_URL).tx(shop.companyId, (q) => moveBooks(q, shop.companyId, to));
    await expect(move("quickbooks-online")).rejects.toThrow("connect QuickBooks first");
    await theirs(shop);
    await startClose(env, { companyId: shop.companyId, memberId: "olive", via: "agent" }, NOV);
    await expect(move("quickbooks-online")).rejects.toThrow("under way");
    const idle = await seed(demoShop()); await theirs(idle);
    await database(env.OWNER_URL).tx(idle.companyId, (q) => moveBooks(q, idle.companyId, "quickbooks-online"));
    expect(await rows(idle.companyId, "SELECT adapter FROM companies")).toEqual([{ adapter: "quickbooks-online" }]);
  });
});
