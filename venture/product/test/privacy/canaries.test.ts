// Why: made-up people are planted where personal data comes in, and then looked for in all that leaves us: what the
// model was sent, what the model's provider would log, our logs, and what we keep. docs/personal-data-flows.md
import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import table from "../../docs/personal-data-flows.md?raw";
import { conversationName } from "../../src/conversations.ts";
import { database } from "../../src/db.ts";
import { FilterDown, seam } from "../../src/privacy/filter.ts";
import { collect } from "../../src/learning/experience.ts";
import { refusal } from "../../src/learning/rules.ts";
import { FLOWS, forgetOld, hide, KEEP_DAYS, restore } from "../../src/privacy/privacy.ts";
import { as } from "../people.ts";
import { plan, resetPlan } from "../script.ts";
import { demoShop, rows, seed } from "../seed.ts";

const PERSON = "Zanele Canary";
const PHONE = "+27 11 555 0199";
const EMAIL = "zanele.canary@example.com";
const ACCOUNT = "0987-6543-2109";
const ALL = [PERSON, PHONE, EMAIL, ACCOUNT];
const NOV = "2026-11";
const image = { mimeType: "image/png", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 5]) };
const planted = (text: string) => ALL.filter((c) => text.includes(c));

const lines: string[] = [];
beforeEach(() => {
  lines.length = 0;
  for (const how of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, how).mockImplementation((...a) => { lines.push(a.map(String).join(" ")); });
});
const found = seam.ask;
afterEach(() => { seam.ask = found; vi.restoreAllMocks(); });
const down = () => { seam.ask = async () => { throw new Error(`can't connect, while checking ${PERSON}`); }; };

async function shop() {
  const { companyId } = await seed(demoShop());
  const chat = (id = "chat") => env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, id));
  return { companyId, chat };
}
/** What the model gets to see, answers and tool results of every turn. */
function watch(): string[] {
  const seen: string[] = [];
  plan.byMessage = () => { seen.push(plan.prompt + JSON.stringify(plan.headers)); return plan.steps; };
  return seen;
}

describe("a conversation", () => {
  it("the model works with placeholders, and the books get the real payee from our database", async () => {
    const { companyId, chat } = await shop();
    resetPlan([
      { tool: "record_expense", input: (m: string) => ({ supplier: "[PERSON_1]", what: "cleaning, call [PHONE_1]", tax: null, date: `${NOV}-12`, amount: "45.00", currency: "USD", receiptId: /Its ID is (\w{64})/.exec(m)![1], paidFrom: "cash" }) as never },
      { text: "I noted 45.00 to [PERSON_1], account [ACCOUNT_1]. [PERSON_9] is nobody." },
    ]);
    const seen = watch();
    await chat().receive("olive", { id: "m1", text: `Paid ${PERSON} 45.00 on ${NOV}-12, account ${ACCOUNT}, ${PHONE}, ${EMAIL}. Again: ${PERSON}`, receipt: image });
    // The owner reads the real names again. What nobody stands behind stays as it is.
    expect(await chat().result("m1")).toEqual({ status: "answered", text: `I noted 45.00 to ${PERSON}, account ${ACCOUNT}. [PERSON_9] is nobody.` });
    expect(seen).toHaveLength(2);
    expect(seen[0]).toContain(`Paid [PERSON_1] 45.00 on ${NOV}-12, account [ACCOUNT_1], [PHONE_1], [EMAIL_1]. Again: [PERSON_1]`);
    expect(planted(seen.join(""))).toEqual([]);
    expect(planted(lines.join("\n"))).toEqual([]);
    const books = JSON.stringify(await rows(companyId, "SELECT * FROM proposals"));
    expect(books).toContain(PERSON);
    expect(books).toContain(PHONE);
    expect(books).not.toContain("[PERSON_1]");
    // The conversation keeps what the model saw, and not the names.
    const kept = await runInDurableObject(chat(), async (_, state) => {
      const tables = state.storage.sql.exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf%' AND name NOT LIKE 'sqlite%'").toArray();
      return JSON.stringify([[...(await state.storage.list())], tables.map((t) => state.storage.sql.exec(`SELECT * FROM "${t.name}"`).toArray().map((r) => Object.values(r).map((v) => (v instanceof ArrayBuffer ? new TextDecoder().decode(v) : v))))]);
    });
    expect(kept).toContain("[PERSON_1]");
    expect(planted(kept)).toEqual([]);
  });

  it("a photo stays with us: the model gets its ID, and not one byte of the picture", async () => {
    const { companyId, chat } = await shop();
    resetPlan([{ text: "Whom did you pay, when and how much?" }]);
    const seen = watch();
    await chat().receive("olive", { id: "m1", text: "Here is a bill", receipt: image });
    await chat().result("m1");
    expect(seen.join("")).toContain("You can't see it.");
    expect(seen.join("")).not.toMatch(/image\/png|"type":"image"/);
    expect(seen.join("")).not.toContain(Buffer.from(image.bytes).toString("base64"));
    expect((await env.RECEIPTS.list({ prefix: `company/${companyId}/` })).objects).toHaveLength(1);
  });

  it("a name in the bank's lines is hidden from the model too", async () => {
    const { companyId, chat } = await shop();
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE bank_lines SET reference = $1 WHERE company_id = $2 AND bank_id = (SELECT min(bank_id) FROM bank_lines WHERE company_id = $2)", [`TRANSFER ${PERSON} ${ACCOUNT}`, companyId]));
    resetPlan([{ tool: "list_transactions", input: { period: NOV } }, { text: "Done." }]);
    const seen = watch();
    await chat().receive("olive", { id: "m1", text: "What is in November?" });
    await chat().result("m1");
    expect(seen.join("")).toContain("TRANSFER [PERSON_1] [ACCOUNT_1]");
    expect(planted(seen.join(""))).toEqual([]);
  });

  it("a placeholder means nothing in another conversation, or in another shop", async () => {
    const [a, b] = [await shop(), await shop()];
    expect(await hide(env, a.companyId, "one", `for ${PERSON}`)).toBe("for [PERSON_1]");
    expect(await restore(env, a.companyId, "one", { to: ["[PERSON_1]"], n: 1, none: null })).toEqual({ to: [PERSON], n: 1, none: null });
    expect(await restore(env, a.companyId, "two", "[PERSON_1]")).toBe("[PERSON_1]");
    expect(await restore(env, b.companyId, "one", "[PERSON_1]")).toBe("[PERSON_1]");
  });

  it("two texts at once never share a number", async () => {
    const { companyId } = await shop();
    const mail = (n: number) => `p${n}@example.com`;
    const hidden = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => hide(env, companyId, "c", mail(n))));
    expect(new Set(hidden).size).toBe(6);
    expect(await Promise.all(hidden.map((h) => restore(env, companyId, "c", h)))).toEqual([1, 2, 3, 4, 5, 6].map(mail));
  });

  it("what an owner types can't open somebody else's name", async () => {
    const { companyId } = await shop();
    // The brackets are only text. They open what this same conversation already said, and nothing more.
    expect(await restore(env, companyId, "mine", "[PERSON_1] [ACCOUNT_1]")).toBe("[PERSON_1] [ACCOUNT_1]");
  });
});

describe("the names an owner told us to hide", () => {
  const blind = () => { seam.ask = async () => []; }; // a filter that misses every name
  it("are hidden where the filter misses them: in capitals on a bank line, in Urdu, and in feedback", async () => {
    const [{ companyId, chat }, other] = [await shop(), await shop()];
    blind();
    const olive = await as(companyId, "olive");
    expect((await olive.form("/names", { names: `  zanele   canary \nAli\nاحمد رضا\n` })).status).toBe(200);
    expect(await (await olive.get("/names")).text()).toContain("zanele canary");
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE bank_lines SET reference = 'IBFT ZANELE CANARY' WHERE company_id = $1 AND bank_id = (SELECT min(bank_id) FROM bank_lines WHERE company_id = $1)", [companyId]));
    resetPlan([{ tool: "list_transactions", input: { period: NOV } }, { text: "Paid to [PERSON_1]." }]);
    const seen = watch();
    await chat().receive("olive", { id: "m1", text: "Zanele Canary ko 500 diye, aur احمد رضا ko 200. Ali ke sath, Alina nahi. It was quality." });
    expect(await chat().result("m1")).toMatchObject({ text: `Paid to ${PERSON}.` });
    expect(seen.join("")).toMatch(/\[PERSON_1\] ko 500 diye, aur \[PERSON_2\] ko 200\. \[PERSON_3\] ke sath, Alina nahi\. It was quality\./);
    expect(seen.join("")).toContain("IBFT [PERSON_4]");
    expect(seen.join("")).not.toMatch(/zanele|احمد/i);
    await olive.form("/feedback", { kind: "bug", job: "", text: "ZANELE CANARY saw it" });
    expect(await rows(companyId, "SELECT body FROM feedback")).toEqual([{ body: "[PRIVATE_PERSON] saw it" }]);
    // Another shop's list is its own.
    expect(await hide(env, other.companyId, "c", `for ${PERSON}`)).toBe(`for ${PERSON}`);
    await olive.form("/names", { remove: "Ali" });
    expect(await rows(companyId, "SELECT name FROM known_names WHERE name = 'Ali'")).toEqual([]);
  });

  it("don't open the door when the filter is down, and only the owner keeps the list", async () => {
    const { companyId } = await shop();
    await (await as(companyId, "olive")).form("/names", { names: PERSON });
    down();
    await expect(hide(env, companyId, "c", PERSON)).rejects.toThrow(FilterDown);
    const rae = await as(companyId, "rae");
    expect([(await rae.get("/names")).status, (await rae.form("/names", { names: "Someone Else" })).status]).toEqual([403, 403]);
    const olive = await as(companyId, "olive");
    expect((await olive.form("/names", { names: "Fine Name\n7" })).status).toBe(400);
    expect((await olive.form("/names", { names: Array.from({ length: 201 }, (_, i) => `Name ${i} X`).join("\n") })).status).toBe(429);
    expect(await rows(companyId, "SELECT name FROM known_names")).toEqual([{ name: PERSON }]);
  });
});

describe("feedback", () => {
  it("is kept without the names in it", async () => {
    const { companyId } = await shop();
    const olive = await as(companyId, "olive");
    expect((await olive.form("/feedback", { kind: "bug", job: "", text: `${PERSON} saw a wrong total. ${EMAIL}, ${ACCOUNT}` })).status).toBe(200);
    expect(await rows(companyId, "SELECT body FROM feedback")).toEqual([{ body: "[PRIVATE_PERSON] saw a wrong total. [email], [ACCOUNT_NUMBER]" }]);
    // We ourselves can read whom it is about. The Worker, which talks to the model, can't.
    const [kept] = await database(env.OWNER_URL).tx(companyId, (q) => q<{ said: string }>("SELECT said FROM feedback WHERE company_id = $1", [companyId]));
    expect(kept!.said).toBe(`${PERSON} saw a wrong total. [email], ${ACCOUNT}`);
    await expect(rows(companyId, "SELECT said FROM feedback")).rejects.toThrow(/permission denied/);
    expect(planted(lines.join("\n"))).toEqual([]);
  });
});

describe("when the filter doesn't answer", () => {
  it("a message isn't taken, and the model hears nothing", async () => {
    const { companyId, chat } = await shop();
    resetPlan([{ text: "hello" }]);
    down();
    expect(await chat().receive("olive", { id: "m1", text: `Paid ${PERSON}` })).toEqual({ taken: false, reason: expect.stringContaining("try again") });
    expect(plan.modelCalls).toBe(0);
    expect(await rows(companyId, "SELECT 1 FROM placeholders")).toEqual([]);
    expect(planted(lines.join("\n"))).toEqual([]);
    seam.ask = found; // and the same message is taken once it is back
    expect(await chat().receive("olive", { id: "m1", text: `Paid ${PERSON}` })).toEqual({ taken: true });
  });

  it("a tool's answer is held back, the work it did stays done, and the model is told", async () => {
    const { companyId, chat } = await shop();
    resetPlan([
      { tool: "record_expense", input: (m: string) => { down(); return { supplier: "[PERSON_1]", what: "cleaning", tax: null, date: `${NOV}-12`, amount: "45.00", currency: "USD", receiptId: /Its ID is (\w{64})/.exec(m)![1], paidFrom: "cash" } as never; } },
      { text: "Please look on your page." },
    ]);
    await chat().receive("olive", { id: "m1", text: `Paid ${PERSON}`, receipt: image });
    await chat().result("m1");
    expect(plan.toolResults.join("")).toContain("Don't run it again");
    expect(planted(plan.prompt + lines.join("\n"))).toEqual([]);
    expect(await rows(companyId, "SELECT 1 FROM proposals")).toHaveLength(1);
  });

  it("feedback isn't kept, and the person is told so", async () => {
    const { companyId } = await shop();
    const olive = await as(companyId, "olive");
    down();
    const page = await olive.form("/feedback", { kind: "bug", job: "", text: `${PERSON} saw it` });
    expect(page.status).toBe(503);
    expect(await page.text()).toContain("Nothing was kept");
    expect(await rows(companyId, "SELECT 1 FROM feedback")).toEqual([]);
  });

  it("an answer that doesn't fit the text, or a text too long to check, counts as no answer", async () => {
    const { companyId } = await shop();
    seam.ask = async () => [{ label: "private_person", start: 0, end: 999, score: 1 }];
    await expect(hide(env, companyId, "c", "short")).rejects.toThrow(FilterDown);
    await expect(hide(env, companyId, "c", "x".repeat(40_001))).rejects.toThrow(FilterDown);
  });
});

describe("what stands behind placeholders", () => {
  it(`is gone ${KEEP_DAYS} days after it was last used, and not before`, async () => {
    const { companyId } = await shop();
    await hide(env, companyId, "c", `${PERSON} ${EMAIL}`);
    const age = (what: string, days: number) => database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE placeholders SET used_at = now() - make_interval(days => $3) WHERE company_id = $1 AND value = $2", [companyId, what, days]));
    await age(PERSON, KEEP_DAYS + 1);
    await age(EMAIL, KEEP_DAYS - 1);
    await forgetOld(env, companyId);
    expect(await rows(companyId, "SELECT value FROM placeholders")).toEqual([{ value: EMAIL }]);
  });
});

describe("what we keep to learn from", () => {
  it("experience, a dream and memory hold no name, and a job waits while the filter is down", async () => {
    const { companyId, chat } = await shop();
    resetPlan([{ text: `Noted for ${PERSON}.` }]);
    await chat().receive("olive", { id: "m1", text: `${PERSON} at ${EMAIL} is always supplies` });
    await chat().result("m1");
    down();
    await expect(collect(env, companyId)).rejects.toThrow(FilterDown);
    expect(await rows(companyId, "SELECT 1 FROM experience")).toEqual([]);
    seam.ask = found;
    expect(await collect(env, companyId)).toBe(1);
    const kept = JSON.stringify(await rows(companyId, "SELECT * FROM experience"));
    expect(kept).toContain("is always supplies");
    expect(planted(kept)).toEqual([]);
    expect(refusal({ kind: "lesson", text: `Payments to ${EMAIL} are supplies`, evidence: ["a", "b", "c"] }, ["a", "b", "c"].map((id) => ({ experience_id: id, correlation_id: id, work: "message", judged: "accepted", signals: [] })))).toMatch(/about a person/);
  });
});

it("the table people read says what the code does", () => {
  for (const [name, flow] of Object.entries(FLOWS)) expect(table).toMatch(new RegExp(`\\| \`${name}\` \\|.*\\| ${flow.action} \\|`));
  expect(table).toContain(`${KEEP_DAYS} days`);
});
