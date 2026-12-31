// Why: a shop's own records come in through the door, checked and approved, or not at all. And a wrong expense can be undone.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { startClose } from "../../src/closing/start.ts";
import { readRecords } from "../../src/import/records.ts";
import { as, browser, eventually } from "../people.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";
import { openDoor } from "../../src/doors.ts";
import { readShops } from "../../src/weekly-report.ts";
import type { Caller } from "../../src/dsor/port.ts";

const BANK = "date,description,money in,money out\n2026-11-03,INV-7 cafe,250.00,\n2026-11-09,\"MILL, NORTH\",,80.5\n2026-11-09,\"MILL, NORTH\",,80.5\n2026-11-28,CARD 4411,,20\n";
const ACCOUNTS = "code,name,kind,private\nsales,Sales,income,\nflour,Flour,expense,no\nwages,Wages,expense,yes\n";
const PAPERS = "number,kind,amount,expected date,account\nINV-7,invoice,250.00,2026-11-05,sales\n";
const month = { period: "2026-11", opening: "1000.00", closing: "1069.00", currency: "USD" };

/** A shop as it is after "Add a shop": five accounts and nothing else. */
async function newShop() {
  const shop = await seed(demoShop("native-neon", { documents: [], lines: [], statement: { period: "2025-01", opening: "0.00", closing: "0.00", currency: "USD" } }));
  await (await import("../../src/db.ts")).database(env.OWNER_URL).tx(shop.companyId, async (q) => { await q("DELETE FROM accounts WHERE kind IN ('income', 'expense')"); await q("DELETE FROM statements"); });
  return { companyId: shop.companyId, owner: await as(shop.companyId, "olive"), accountant: await as(shop.companyId, "rae") };
}
function sheet(over: Record<string, string | null> = {}) {
  const form = new FormData();
  const all: Record<string, string | null> = { banks: "1", period: "2026-11", opening: "1000.00", closing: "1069.00", bank: BANK, accounts: ACCOUNTS, documents: PAPERS, ...over };
  for (const [name, value] of Object.entries(all)) {
    if (value === null) continue;
    if (/^(bank\d?|accounts|documents)$/.test(name)) form.set(name, new File([value], `${name}.csv`, { type: "text/csv" }));
    else form.set(name, value);
  }
  return form;
}
const kept = async (companyId: string) => ({
  lines: await rows<{ bank_id: string; amount: string }>(companyId, "SELECT bank_id, amount FROM bank_lines ORDER BY bank_id"),
  statements: await rows(companyId, "SELECT period FROM statements"),
  documents: await rows(companyId, "SELECT number FROM open_documents"),
  accounts: await rows<{ code: string; owner_only: boolean }>(companyId, "SELECT code, owner_only FROM accounts WHERE kind IN ('income', 'expense') ORDER BY code"),
});
const nothing = { lines: [], statements: [], documents: [], accounts: [] };
async function decide(shop: Awaited<ReturnType<typeof newShop>>, decision: "approve" | "reject") {
  const home = await (await shop.accountant.get("/")).text();
  const path = /\/approve\/[\w-]+\.[\w-]+/.exec(home)![0];
  const page = await (await shop.accountant.get(path)).text();
  const done = await shop.accountant.form(path, { decision, payloadHash: /name="payloadHash" value="(\w+)"/.exec(page)![1]!, note: "" });
  return { page, status: done.status };
}

describe("reading the files", () => {
  const read = (files: object, over: object = {}) => readRecords({ bank: BANK, accounts: ACCOUNTS, documents: PAPERS, ...files }, { ...month, ...over });
  const problems = (files: object, over: object = {}) => { const out = read(files, over); return "problems" in out ? out.problems.join("\n") : "none"; };

  it("reads exact amounts, quoted commas, and two payments that look alike", () => {
    const out = read({});
    if ("problems" in out) throw new Error(out.problems.join());
    expect(out.records.lines.map((l) => [l.direction, l.money.amount, l.reference])).toEqual([["in", "250.00", "INV-7 cafe"], ["out", "80.50", "MILL, NORTH"], ["out", "80.50", "MILL, NORTH"], ["out", "20.00", "CARD 4411"]]);
    expect(new Set(out.records.lines.map((l) => l.bankId)).size).toBe(4);
    expect(out.records.accounts.find((a) => a.code === "wages")).toMatchObject({ kind: "expense", ownerOnly: true });
  });
  it("reads what a spreadsheet saves: a mark at the start, and Windows line ends", () => {
    expect(problems({ bank: `\ufeff${BANK.replaceAll("\n", "\r\n")}` })).toBe("none");
  });
  it.each([
    ["a date that could be two days", { bank: BANK.replace("2026-11-03", "03/11/2026") }, /bank, line 2: .*2026-11-03/],
    ["a day that doesn't exist", { bank: BANK.replace("2026-11-28", "2026-11-31") }, /bank, line 5/],
    ["a day in another month", { bank: BANK.replace("2026-11-28", "2026-12-01") }, /bank, line 5: .*2026-11/],
    ["thousands with a comma", { bank: BANK.replace("250.00", "\"1,250.00\"") }, /bank, line 2: .*1250.00/],
    ["money both in and out", { bank: BANK.replace("250.00,", "250.00,3.00") }, /bank, line 2/],
    ["neither in nor out", { bank: BANK.replace("250.00,", ",") }, /bank, line 2/],
    ["a missing column", { bank: "date,description\n2026-11-03,x\n" }, /bank: .*money in/],
    ["semicolons", { bank: BANK.replaceAll(",", ";") }, /commas/],
    ["a quote never closed", { bank: "date,description,money in,money out\n2026-11-03,\"x,1.00,\n" }, /quote/],
    ["an account that isn't there", { documents: PAPERS.replace(",sales", ",cakes") }, /papers, line 2: .*cakes/],
    ["a second bank account", { accounts: "code,name,kind\nbank2,Other bank,bank\n" }, /accounts, line 2/],
    ["one paper twice", { documents: `${PAPERS}INV-7,invoice,250.00,2026-11-05,sales\n` }, /papers, line 3/],
  ])("refuses %s, and names the line", (_what, files, says) => expect(problems(files)).toMatch(says));
  it("says how much is missing when the lines don't lead to the closing balance", () => {
    expect(problems({}, { closing: "1070.00" })).toMatch(/1\.00 USD/);
  });
});

const HBL = "date,description,money in,money out\n2026-11-10,FROM OWN ACCOUNT,80.50,\n2026-11-09,\"MILL, NORTH\",,80.5\n2026-11-20,PAPER BAGS,,30\n";
const two = { banks: "2", name: "Main", bank2: HBL, name2: "HBL shop", opening2: "500.00", closing2: "470.00", accounts: null, documents: null };
const NEXT = "date,description,money in,money out\n2026-12-01,x,,20\n";

describe("a shop with two bank accounts", () => {
  const come = async (shop: Awaited<ReturnType<typeof newShop>>, over: Record<string, string | null> = {}) => {
    expect((await shop.owner.upload("/records", sheet({ ...two, ...over }))).status).toBe(200);
    return decide(shop, "approve");
  };
  it("both come in, each checked against its own balances, and the accountant sees which is which", async () => {
    const shop = await newShop();
    const { page } = await come(shop);
    for (const word of ["Main", "HBL shop", "1069.00", "470.00", "PAPER BAGS"]) expect(page).toContain(word);
    expect((await eventually(() => kept(shop.companyId), (k) => k.lines.length > 0)).lines).toHaveLength(7); // the same payment from each account is two payments
    expect(await rows(shop.companyId, "SELECT account, count(*)::int AS n FROM bank_lines GROUP BY 1 ORDER BY 1")).toEqual([{ account: "HBL shop", n: 3 }, { account: "Main", n: 4 }]);
    expect(await rows(shop.companyId, "SELECT opening, closing FROM statements")).toEqual([{ opening: "1500.00", closing: "1539.00" }]);

    // Money moved between the two isn't a purchase. We can't know that, so the question says what we see.
    await startClose(env, { companyId: shop.companyId, memberId: "olive", via: "agent" }, "2026-11");
    const asked = await eventually(() => rows<{ question: string }>(shop.companyId, "SELECT question FROM questions WHERE status = 'waiting'"), (q) => q.length === 7);
    const about = (what: string) => asked.filter((q) => q.question.includes(what)).map((q) => q.question);
    expect(about("FROM OWN ACCOUNT")[0]).toMatch(/into HBL shop.*own accounts/s);
    expect(about("MILL, NORTH").filter((q) => /from Main.*own accounts/s.test(q))).toHaveLength(2);
    expect(about("PAPER BAGS")[0]).toMatch(/from HBL shop/);
    expect(about("PAPER BAGS")[0]).not.toMatch(/own accounts/);
  });
  it("one of them is forgotten: nothing comes in, and we say so", async () => {
    const shop = await newShop();
    const one = await shop.owner.upload("/records", sheet({ banks: "2" }));
    expect([one.status, await one.text()]).toEqual([400, expect.stringMatching(/2 bank accounts.*1/s)]);
    const unsaid = await shop.owner.upload("/records", sheet({ banks: null }));
    expect([unsaid.status, await unsaid.text()]).toEqual([400, expect.stringMatching(/how many bank accounts/i)]);
    expect(await rows(shop.companyId, "SELECT 1 FROM proposals")).toEqual([]);
  });
  it("one of them has a line missing: the other one doesn't hide it", async () => {
    const shop = await newShop();
    const out = await shop.owner.upload("/records", sheet({ ...two, closing: "1059.00", closing2: "480.00" })); // together they'd be right
    expect([out.status, await out.text()]).toEqual([400, expect.stringMatching(/Main:.*HBL shop:/s)]);
  });
  it("the same file for both is refused, since its payments would be counted twice", async () => {
    const shop = await newShop();
    const out = await shop.owner.upload("/records", sheet({ ...two, bank2: BANK, opening2: "1000.00", closing2: "1069.00" }));
    expect([out.status, await out.text()]).toEqual([400, expect.stringMatching(/same file/)]);
  });
  it("two accounts in which nothing happened have the same empty file, and that is fine", async () => {
    const shop = await newShop();
    const empty = "date,description,money in,money out\n";
    expect((await shop.owner.upload("/records", sheet({ ...two, bank: empty, closing: "1000.00", bank2: empty, closing2: "500.00" }))).status).toBe(200);
  });
  it("the next month needs the same accounts, and each begins where it ended", async () => {
    const shop = await newShop();
    await come(shop);
    await eventually(() => kept(shop.companyId), (k) => k.lines.length > 0);
    const december = (over: Record<string, string | null>) => shop.owner.upload("/records", sheet({ ...two, period: "2026-12", bank: NEXT, opening: "1069.00", closing: "1049.00", bank2: NEXT.replace(",x,", ",y,"), opening2: "470.00", closing2: "450.00", ...over }));
    const forgot = await december({ banks: "1", bank2: null, name2: null, opening2: null, closing2: null });
    expect([forgot.status, await forgot.text()]).toEqual([409, expect.stringMatching(/HBL shop/)]);
    const gap = await december({ opening2: "480.00", closing2: "460.00" });
    expect([gap.status, await gap.text()]).toEqual([409, expect.stringMatching(/HBL shop.*470\.00/s)]);
    expect((await december({})).status).toBe(200);
  });
  it("a name that could be an account number, or is there twice, is refused", async () => {
    const shop = await newShop();
    for (const name2 of ["HBL 01234567", "main", ""]) expect((await shop.owner.upload("/records", sheet({ ...two, name2 }))).status).toBe(400);
  });
  it("the door checks the accounts again", async () => {
    const shop = await newShop();
    await env.RECEIPTS.put(`company/${shop.companyId}/imports/${"a".repeat(64)}`, "x");
    const parts = [{ name: "A", opening: "0.00", closing: "5.00" }, { name: "B", opening: "1.00", closing: "1.00" }];
    const good = { period: "2026-11", statement: { opening: "1.00", closing: "6.00", parts }, lines: [{ bankId: "x1", account: "A", date: "2026-11-02", money: { amount: "5.00", currency: "USD" }, direction: "in", reference: "A", isReversal: false }], accounts: [], documents: [], files: [{ name: "bank", sha256: "a".repeat(64) }] };
    const say = async (over: object) => { const out = await openDoor(env).propose({ companyId: shop.companyId, memberId: "olive", via: "direct" }, "import_records", { ...good, ...over }, crypto.randomUUID(), { conversationId: "t" }); return out.status === "DENIED" ? out.code : out.status; };
    expect(await say({ lines: [{ ...good.lines[0], account: "B" }] })).toBe("NOT_RECONCILED");
    expect(await say({ lines: [{ ...good.lines[0], account: "C" }] })).toBe("UNKNOWN_ACCOUNT");
    expect(await say({ statement: { ...good.statement, opening: "0.00", closing: "5.00" } })).toBe("NOT_RECONCILED");
    expect(await say({})).toBe("PENDING");
  });
});

describe("a shop's records", () => {
  it("wait for the accountant, who sees all of them, and then come in once", async () => {
    const shop = await newShop();
    const sent = await shop.owner.upload("/records", sheet());
    expect([sent.status, await kept(shop.companyId)]).toEqual([200, nothing]);
    const { page, status } = await decide(shop, "approve");
    for (const word of ["1000.00", "1069.00", "MILL, NORTH", "Wages", "INV-7"]) expect(page).toContain(word);
    expect(status).toBe(200);
    const after = await eventually(() => kept(shop.companyId), (k) => k.lines.length > 0);
    expect(after.lines).toHaveLength(4);
    expect(after.accounts).toEqual([{ code: "flour", owner_only: false }, { code: "sales", owner_only: false }, { code: "wages", owner_only: true }]);
    expect([after.statements, after.documents]).toEqual([[{ period: "2026-11" }], [{ number: "INV-7" }]]);

    await shop.owner.upload("/records", sheet());
    expect(await kept(shop.companyId)).toEqual(after);
    expect(await rows(shop.companyId, "SELECT 1 FROM proposals")).toHaveLength(1);
    const counted = async () => (await readShops(appDb(), new Date(Date.now() + 60_000))).find((s) => s.companyId === shop.companyId)!.jobs;
    expect(await counted()).toEqual([]); // the shop's own work, and no success of ours
    const files = await env.RECEIPTS.list({ prefix: `company/${shop.companyId}/imports/` });
    expect(files.objects).toHaveLength(3); // what was sent, as it was sent

    // The month can now be closed: one line matches its invoice, and three are asked about.
    await startClose(env, { companyId: shop.companyId, memberId: "olive", via: "agent" }, "2026-11");
    const asked = () => rows(shop.companyId, "SELECT 1 FROM questions WHERE status = 'waiting'");
    expect(await eventually(asked, (q) => q.length === 3)).toHaveLength(3);
  });

  it("sent back: nothing comes in, and a corrected file can be sent", async () => {
    const shop = await newShop();
    await shop.owner.upload("/records", sheet());
    await decide(shop, "reject");
    expect(await (await shop.owner.upload("/records", sheet())).text()).toMatch(/accountant/i); // the same file may be right after all
    await decide(shop, "approve");
    expect((await eventually(() => kept(shop.companyId), (k) => k.lines.length > 0)).lines).toHaveLength(4);
  });

  it("malformed: nothing waits, nothing is kept, and the refusal is written down without the shop's words", async () => {
    const shop = await newShop();
    const out = await shop.owner.upload("/records", sheet({ bank: BANK.replace("2026-11-28,CARD 4411", "28.11.2026,SECRET NAME") }));
    expect(out.status).toBe(400);
    expect(await out.text()).toMatch(/bank, line 5/);
    expect([await kept(shop.companyId), await rows(shop.companyId, "SELECT 1 FROM proposals")]).toEqual([nothing, []]);
    const audit = await rows<{ operation: string; outcome: string; reason: string }>(shop.companyId, "SELECT operation, outcome, reason FROM audit");
    expect(audit).toMatchObject([{ operation: "import_records", outcome: "DENY" }]);
    expect(audit[0]!.reason).not.toContain("SECRET");
    expect((await env.RECEIPTS.list({ prefix: `company/${shop.companyId}/imports/` })).objects).toEqual([]);
  });

  it("the door checks again, whatever the page let through", async () => {
    const shop = await newShop();
    const caller: Caller = { companyId: shop.companyId, memberId: "olive", via: "direct" };
    const good = { period: "2026-11", statement: { opening: "0.00", closing: "5.00" }, lines: [{ bankId: "x1", date: "2026-11-02", money: { amount: "5.00", currency: "USD" }, direction: "in", reference: "A", isReversal: false }], accounts: [], documents: [], files: [{ name: "bank", sha256: "a".repeat(64) }] };
    const say = async (over: object) => { const out = await openDoor(env).propose(caller, "import_records", { ...good, ...over }, crypto.randomUUID(), { conversationId: "t" }); return out.status === "DENIED" ? out.code : out.status; };
    expect(await say({})).toBe("NO_FILE");
    await env.RECEIPTS.put(`company/${shop.companyId}/imports/${"a".repeat(64)}`, "x");
    expect(await say({ statement: { opening: "0.00", closing: "6.00" } })).toBe("NOT_RECONCILED");
    expect(await say({ lines: [{ ...good.lines[0], money: { amount: "5.00", currency: "EUR" } }] })).toBe("CURRENCY");
    expect(await say({ lines: [good.lines[0], good.lines[0]], statement: { opening: "0.00", closing: "10.00" } })).toBe("LINE_TWICE");
    expect(await say({ company: "another" })).toBe("INVALID_INPUT");
    expect(await say({})).toBe("PENDING");
  });

  it("a month comes in once, and the next begins where it ended", async () => {
    const shop = await newShop();
    await shop.owner.upload("/records", sheet());
    await decide(shop, "approve");
    await eventually(() => kept(shop.companyId), (k) => k.lines.length > 0);
    const again = await shop.owner.upload("/records", sheet({ bank: BANK.replace("CARD 4411", "CARD 5500"), accounts: null, documents: null }));
    expect([again.status, await again.text()]).toEqual([409, expect.stringMatching(/2026-11 .*already/)]);
    const gap = await shop.owner.upload("/records", sheet({ period: "2026-12", opening: "1000.00", closing: "980.00", bank: "date,description,money in,money out\n2026-12-01,x,,20\n", accounts: null, documents: null }));
    expect([gap.status, await gap.text()]).toEqual([409, expect.stringMatching(/1069\.00/)]);
  });

  it("only an owner sends them, from our own page, and with an accountant to check", async () => {
    const shop = await newShop();
    expect((await shop.accountant.upload("/records", sheet())).status).toBe(403);
    expect((await (await as(shop.companyId, "vic")).upload("/records", sheet())).status).toBe(403);
    expect((await browser().upload("/records", sheet())).status).toBe(303);
    await (await import("../../src/db.ts")).database(env.OWNER_URL).tx(shop.companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'rae'"));
    const alone = await shop.owner.upload("/records", sheet());
    expect([alone.status, await alone.text()]).toEqual([409, expect.stringMatching(/accountant/i)]);
  });

  it("tenant isolation: one shop's records never reach another, also with the same files", async () => {
    const [mine, theirs] = [await newShop(), await newShop()];
    await theirs.owner.upload("/records", sheet());
    await decide(theirs, "approve");
    await eventually(() => kept(theirs.companyId), (k) => k.lines.length > 0);
    expect(await kept(mine.companyId)).toEqual(nothing);
    await mine.owner.upload("/records", sheet());
    expect((await decide(mine, "approve")).status).toBe(200);
    expect((await eventually(() => kept(mine.companyId), (k) => k.lines.length > 0)).lines).toHaveLength(4);
  });
});

describe("a wrong expense", () => {
  async function withExpense() {
    const shop = await seed(demoShop());
    const caller: Caller = { companyId: shop.companyId, memberId: "olive", via: "direct" };
    const books = await openDoor(env).read(caller, "read_report", async (b) => b);
    if (books.status !== "OK") throw new Error();
    await books.value.postEntries(caller, "2026-11", [{ date: "2026-11-25", debit: "supplies", credit: "in-transit", money: { amount: "60.00", currency: "USD" }, description: "Corner Shop: cloths" }], "k-1", { sha256: "aa", supplier: "Corner Shop", date: "2026-11-25", money: { amount: "60.00", currency: "USD" } });
    const entries = () => rows<{ debit: string; credit: string; undoes: string | null }>(shop.companyId, "SELECT debit, credit, undoes FROM entries ORDER BY undoes NULLS FIRST");
    return { shop, caller, entries, books: books.value, companyId: shop.companyId, owner: await as(shop.companyId, "olive"), accountant: await as(shop.companyId, "rae") };
  }

  it("is undone by an opposite entry once the accountant agrees, and never removed", async () => {
    const s = await withExpense();
    expect(await (await s.owner.get("/records?month=2026-11")).text()).toContain("Corner Shop");
    expect((await s.owner.form("/records/undo", { period: "2026-11", entry: "k-1:0", why: "Entered twice" })).status).toBe(200);
    expect(await s.entries()).toHaveLength(1);
    expect((await decide(s, "approve")).page).toContain("Entered twice");
    expect(await eventually(s.entries, (e) => e.length === 2)).toEqual([{ debit: "supplies", credit: "in-transit", undoes: null }, { debit: "in-transit", credit: "supplies", undoes: "k-1:0" }]);
    expect((await s.owner.form("/records/undo", { period: "2026-11", entry: "k-1:0", why: "Again" })).status).toBe(409);
    expect(await s.entries()).toHaveLength(2);
  });

  it("marks the job that recorded it as corrected, also after it was accepted", async () => {
    const shop = await seed(demoShop());
    const { companyId } = shop;
    const [olive, rae] = [{ companyId, memberId: "olive", via: "agent" as const }, { companyId, memberId: "rae", via: "direct" as const }];
    await env.RECEIPTS.put(`company/${companyId}/receipts/${"b".repeat(64)}`, "x");
    const door = openDoor(env);
    const out = await door.propose(olive, "record_expense", { receiptId: "b".repeat(64), supplier: "S", date: "2026-11-20", money: { amount: "9.00", currency: "USD" }, what: "x", paidFrom: "cash" }, "e-1", { conversationId: "c", correlationId: "the-job" });
    if (out.status === "DENIED") throw new Error(out.reason);
    await door.decide(rae, out.proposalId, "approve", (await door.show(rae, out.proposalId))!.payloadHash);
    await door.execute(olive, out.proposalId);
    const owner = await as(companyId, "olive");
    await owner.form("/records/undo", { period: "2026-11", entry: "e-1:0", why: "Wrong shop" });
    await decide({ companyId, owner, accountant: await as(companyId, "rae") }, "approve");
    expect(await rows(companyId, "SELECT correlation_id, work, outcome FROM usage ORDER BY at")).toEqual([{ correlation_id: "the-job", work: "record_expense", outcome: "accepted" }, { correlation_id: "the-job", work: "undo_expense", outcome: "corrected" }]);
  });

  it("in a closed month, is undone today", async () => {
    const s = await withExpense();
    await s.books.closePeriod(s.caller, "2026-11");
    await s.owner.form("/records/undo", { period: "2026-11", entry: "k-1:0", why: "Not ours" });
    await decide(s, "approve");
    await eventually(s.entries, (e) => e.length === 2);
    const [row] = await rows<{ period: string; today: string }>(s.companyId, "SELECT period, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM') AS today FROM postings WHERE idempotency_key <> 'k-1'");
    expect(row!.period).toBe(row!.today);
  });

  it("isn't undone by anyone but an owner, and only what came with a receipt", async () => {
    const s = await withExpense();
    await s.books.postEntries(s.caller, "2026-11", [{ date: "2026-11-14", debit: "electricity", credit: "bank", money: { amount: "80.00", currency: "USD" }, description: "Electricity", bankId: "b2" }], "k-2");
    for (const who of ["rae", "vic"]) expect((await (await as(s.companyId, who)).form("/records/undo", { period: "2026-11", entry: "k-1:0", why: "x" })).status).toBe(403);
    expect((await s.owner.form("/records/undo", { period: "2026-11", entry: "k-2:0", why: "x" })).status).toBe(409);
    const other = await withExpense();
    expect((await other.owner.form("/records/undo", { period: "2026-11", entry: "k-9:0", why: "x" })).status).toBe(409);
    expect(await appDb().tx(s.companyId, (q) => q("SELECT 1 FROM proposals"))).toEqual([]);
  });
});
