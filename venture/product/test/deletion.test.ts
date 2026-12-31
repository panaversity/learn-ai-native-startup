// Why: a deletion is a promise. Each store is looked at with our own eyes, and not only through the script's report.
import { runInDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { conversationName } from "../src/conversations.ts";
import { coordinator } from "../src/coordinator.ts";
import { database } from "../src/db.ts";
import { erase, NotNow, type Remote, TABLES } from "../src/deletion/records.ts";
import { KEPT, leave, overdue } from "../src/deletion/leaving.ts";
import { eraseStores } from "../src/deletion/stores.ts";
import { signLink } from "../src/links.ts";
import { keepReceipt, readReceipt } from "../src/receipts.ts";
import { hide } from "../src/privacy/privacy.ts";
import { signOps } from "../src/ops.ts";
import { draftsOf } from "../src/screens/drafts.ts";
import { as, eventually } from "./people.ts";
import { resetPlan } from "./script.ts";
import { demoShop, feedOf, rows, seed } from "./seed.ts";

const NOV = "2026-11";
const CANARY = "canary-lemonade";
const WORDS = "canary-custard";
const owner = () => database(env.OWNER_URL);
const remote: Remote = (order) => eraseStores(env, order);
const photo = (n: number) => ({ mimeType: "image/png", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, n]) });
const files = async (companyId: string) => (await env.RECEIPTS.list({ prefix: `company/${companyId}/` })).objects.map((o) => o.key);
const dump = async (companyId: string, conversationId: string) => runInDurableObject(env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, conversationId)), async (_, state) => {
  const tables = state.storage.sql.exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf%' AND name NOT LIKE 'sqlite%'").toArray();
  return JSON.stringify([[...(await state.storage.list())], tables.map((t) => state.storage.sql.exec(`SELECT * FROM "${t.name}"`).toArray().map((r) => Object.values(r).map((v) => (v instanceof ArrayBuffer ? new TextDecoder().decode(v) : v))))]);
});
/** Every row of a shop, as text. */
const everything = (companyId: string) => owner().tx(companyId, async (q) => {
  const all: Record<string, string> = {};
  for (const t of TABLES) all[t] = JSON.stringify((await q(`SELECT x::text FROM ${t} x WHERE company_id = $1`, [companyId])).map((r) => r.x).sort());
  return all;
});

/** A shop with a chat, a photo, an expense, a close under way, a draft and a feed. */
async function busy() {
  const { companyId } = await seed(demoShop());
  await owner().tx(companyId, (q) => q(`INSERT INTO auth."organization" (id, name, slug, currency, "createdAt") VALUES ($1, 'Made-up shop', $1, 'USD', now())`, [companyId]));
  const olive = await as(companyId, "olive");
  resetPlan([
    { tool: "record_expense", input: (m: string) => ({ supplier: CANARY, what: `cleaning ${CANARY}`, tax: null, date: `${NOV}-12`, amount: "9.00", currency: "USD", receiptId: /Its ID is (\w{64})/.exec(m)![1], paidFrom: "cash" }) as never },
    { text: `Done with ${CANARY}.` },
  ]);
  const chat = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, "chat"));
  expect(await chat.receive("olive", { id: "m1", text: `I bought ${CANARY}`, receipt: photo(1) })).toEqual({ taken: true });
  await chat.result("m1");
  await draftsOf(env, { companyId, memberId: "olive", via: "direct" }).save("q", { answer: CANARY } as never);
  await hide(env, companyId, "chat", "Ayesha Khan");
  await feedOf(companyId);
  return { companyId, olive, chat };
}
const askedToClose = async (companyId: string, olive: Awaited<ReturnType<typeof as>>) => {
  await olive.post("/api/v1/closes", { period: NOV });
  return eventually(() => rows<{ question_id: string; conversation_id: string }>(companyId, "SELECT question_id, conversation_id FROM questions WHERE status = 'waiting'"), (r) => r.length === 2);
};

describe("deleting a shop", () => {
  it("leaves nothing in any store, and nothing of its neighbour's is touched", async () => {
    const [gone, stays] = [await busy(), await busy()];
    await askedToClose(gone.companyId, gone.olive);
    const [{ job_id: job }] = (await rows<{ job_id: string }>(gone.companyId, "SELECT job_id FROM jobs")) as [{ job_id: string }];
    expect(await dump(gone.companyId, "chat")).toContain(CANARY);
    const neighbour = [await everything(stays.companyId), await files(stays.companyId), (await dump(stays.companyId, "chat")).length > 1000];

    const out = await erase(owner(), remote, gone.companyId, null, "owner");
    expect(out.result.filter((l) => l.left !== 0)).toEqual([]);
    expect(out.done).toBe(true);
    for (const store of ["Durable Objects: conversations", "Durable Objects: drafts of a review", "Workflows", "R2: photos and imported files", "Coordinator: locks and budget", "Postgres: entries", "Postgres: case_records", "Postgres: connections"]) expect(out.result.find((l) => l.store === store)!.found, store).toBeGreaterThan(0);

    // Our own look, store by store.
    expect(Object.values(await everything(gone.companyId)).every((t) => t === "[]")).toBe(true);
    expect(await files(gone.companyId)).toEqual([]);
    expect(await dump(gone.companyId, "chat")).not.toContain(CANARY);
    await expect(env.MONTHLY_CLOSE.get(job)).rejects.toThrow();
    expect(await coordinator(env).remembers(gone.companyId)).toBe(0);
    expect(await draftsOf(env, { companyId: gone.companyId, memberId: "olive", via: "direct" }).load()).toEqual({});
    expect([await everything(stays.companyId), await files(stays.companyId), (await dump(stays.companyId, "chat")).length > 1000]).toEqual(neighbour);

    // What stays is the record: no words, and no plan of IDs.
    const [record] = await rows<{ plan: null; asked_by: string }>(gone.companyId, "SELECT * FROM erasures");
    expect(record).toMatchObject({ plan: null, asked_by: "owner", scope: "company" });
    expect(JSON.stringify(record)).not.toContain(CANARY);
    // And nothing can start for it again.
    expect((await gone.chat.receive("olive", { id: "m2", text: "Hello?" }).catch(() => ({ taken: false }))).taken).toBe(false);
  });

  it("an accountant of two shops stays in the other, and someone in this one only is gone", async () => {
    const [gone, stays] = [await seed(demoShop()), await seed(demoShop())];
    const [both, only] = [`both-${crypto.randomUUID()}`, `only-${crypto.randomUUID()}`];
    for (const m of [both, only]) await as(gone.companyId, m);
    await owner().tx(gone.companyId, async (q) => {
      for (const c of [gone, stays]) await q(`INSERT INTO auth."organization" (id, name, slug, currency, "createdAt") VALUES ($1, 'x', $1, 'USD', now())`, [c.companyId]);
      for (const [c, m] of [[gone, both], [stays, both], [gone, only]] as const) await q(`INSERT INTO auth."member" (id, "organizationId", "userId", role, "createdAt") VALUES ($1, $2, $3, 'reviewer', now())`, [crypto.randomUUID(), c.companyId, m]);
    });
    expect((await erase(owner(), remote, gone.companyId, null, "us")).done).toBe(true);
    const left = await owner().tx("", (q) => q<{ id: string }>(`SELECT id FROM auth."user" WHERE id IN ($1, $2)`, [both, only]));
    expect(left).toEqual([{ id: both }]);
    expect(await owner().tx("", (q) => q(`SELECT "activeOrganizationId" AS shop FROM auth."session" WHERE "userId" IN ($1, $2)`, [both, only]))).toEqual([{ shop: null }]);
    expect(await rows(stays.companyId, `SELECT active FROM members WHERE member_id = '${both}'`)).toEqual([{ active: true }]);
  });

  it("one that broke off isn't called done, and the next run finishes it", async () => {
    const { companyId } = await busy();
    const broken: Remote = async (o) => { if (o.step === "end") throw new Error("the line went dead"); return remote(o); };
    await expect(erase(owner(), broken, companyId, null, "owner")).rejects.toThrow("the line went dead");
    expect(await rows(companyId, "SELECT done_at FROM erasures")).toEqual([{ done_at: null }]);
    await owner().tx(companyId, (q) => q("INSERT INTO companies (company_id, name, currency) VALUES ($1, 'came back', 'USD')", [companyId])); // a write that was late
    expect((await erase(owner(), remote, companyId, null, "owner")).done).toBe(true);
    expect(await rows(companyId, "SELECT 1 FROM companies")).toEqual([]);
    expect(await rows(companyId, "SELECT 1 FROM erasures")).toHaveLength(1);
  });

  it("a row that comes in behind it is seen, and then it isn't called done", async () => {
    const { companyId } = await busy();
    const late: Remote = async (o) => {
      if (o.step === "end") await owner().tx(companyId, (q) => q("INSERT INTO companies (company_id, name, currency) VALUES ($1, 'late', 'USD')", [companyId]));
      return remote(o);
    };
    const out = await erase(owner(), late, companyId, null, "owner");
    expect(out.done).toBe(false);
    expect(out.result.filter((l) => l.left > 0).map((l) => l.store).sort()).toEqual(["Postgres: companies", "Postgres: company_ids"]);
    expect(await rows(companyId, "SELECT done_at FROM erasures")).toEqual([{ done_at: null }]);
  });

  it("knows every table that has a shop's rows", async () => {
    const all = await owner().tx("", (q) => q<{ t: string }>("SELECT c.table_name AS t FROM information_schema.columns c JOIN information_schema.tables USING (table_schema, table_name) WHERE c.table_schema = 'public' AND column_name = 'company_id' AND table_type = 'BASE TABLE'"));
    expect([...TABLES, "erasures"].sort()).toEqual(all.map((r) => r.t).sort());
  });

  it("waits while a posting's result is unknown", async () => {
    const { companyId } = await busy();
    await owner().tx(companyId, (q) => q("UPDATE proposals SET status = 'OUTCOME_UNKNOWN' WHERE company_id = $1", [companyId]));
    await expect(erase(owner(), remote, companyId, null, "owner")).rejects.toThrow(NotNow);
    expect(await rows(companyId, "SELECT 1 FROM erasures")).toEqual([]);
  });
});

describe("a shop that leaves", () => {
  it("loses its chats and every way in now, keeps its books for 90 days, and then goes too", async () => {
    const [gone, stays] = [await busy(), await busy()];
    const books = () => rows(gone.companyId, "SELECT * FROM entries JOIN receipts USING (company_id, idempotency_key)");
    const [before, neighbour] = [await books(), await everything(stays.companyId)];
    expect(before).toHaveLength(1);
    const out = await leave(owner(), remote, gone.companyId, "owner");
    expect(out).toMatchObject({ conversations: 1, left: [] });
    expect(Math.round((out.booksUntil.getTime() - Date.now()) / 86_400_000)).toBe(90);

    expect(await dump(gone.companyId, "chat")).not.toContain(CANARY);
    const now = await everything(gone.companyId);
    expect(Object.entries(now).filter(([t, text]) => text !== "[]" && !(KEPT as readonly string[]).includes(t))).toEqual([]);
    expect(await books()).toEqual(before);
    expect(await files(gone.companyId)).toHaveLength(1); // the bill of that entry
    expect((await gone.olive.get("/api/v1/me")).status).not.toBe(200);
    expect(await everything(stays.companyId)).toEqual(neighbour);

    // Asked twice, the days still count from the first time.
    expect((await leave(owner(), remote, gone.companyId, "owner")).booksUntil).toEqual(out.booksUntil);
    expect(await overdue(owner())).not.toContain(gone.companyId);
    await owner().tx(gone.companyId, (q) => q("UPDATE left_shops SET books_until = now() - interval '1 minute' WHERE company_id = $1", [gone.companyId]));
    expect(await overdue(owner())).toContain(gone.companyId);
    expect((await erase(owner(), remote, gone.companyId, null, "us")).done).toBe(true);
    expect(Object.values(await everything(gone.companyId)).every((t) => t === "[]")).toBe(true);
    expect(await files(gone.companyId)).toEqual([]);
  });

  it("waits while something is undecided, and touches nothing", async () => {
    const { companyId } = await busy();
    await owner().tx(companyId, (q) => q("UPDATE proposals SET status = 'PENDING' WHERE company_id = $1", [companyId]));
    const before = await everything(companyId);
    await expect(leave(owner(), remote, companyId, "owner")).rejects.toThrow(/Settle it first/);
    expect(await everything(companyId)).toEqual(before);
  });
});

describe("deleting one conversation", () => {
  it("removes its words everywhere, and keeps the entry, its receipt and its approval", async () => {
    const { companyId, chat } = await busy();
    const other = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, "other"));
    resetPlan([{ text: "Fine." }]);
    await other.receive("olive", { id: "m1", text: "Keep me", receipt: photo(2) });
    await other.result("m1");
    await chat.receive("olive", { id: "m2", text: `More ${CANARY}`, receipt: photo(3) }); // a photo that nothing in the books rests on
    await chat.result("m2");
    expect(await files(companyId)).toHaveLength(3);
    const books = JSON.stringify(await rows(companyId, "SELECT * FROM entries JOIN receipts USING (company_id, idempotency_key)"));
    expect(books).toContain(CANARY);

    const out = await erase(owner(), remote, companyId, "chat", "member");
    expect(out).toMatchObject({ done: true });
    expect(await dump(companyId, "chat")).not.toContain(CANARY);
    expect(JSON.stringify(await rows(companyId, "SELECT * FROM entries JOIN receipts USING (company_id, idempotency_key)"))).toBe(books);
    expect(await files(companyId)).toHaveLength(2);
    // The words are only where the books need them.
    const left = Object.entries(await everything(companyId)).filter(([, text]) => text.includes(CANARY)).map(([t]) => t).sort();
    expect(left).toEqual(["entries", "proposals", "receipts"]);
    expect(await rows(companyId, "SELECT conversation_id, request FROM assignments")).toEqual([{ conversation_id: "other", request: "Keep me" }]);
    expect(await dump(companyId, "other")).toContain("Keep me");
  });

  it("a photo that is the bill of a payment stays, though it came in this chat. Another one goes", async () => {
    const { companyId } = await busy();
    const [bill, loose] = [await keepReceipt(env, companyId, "chat", photo(8)), await keepReceipt(env, companyId, "chat", photo(9))];
    await owner().tx(companyId, (q) => q("INSERT INTO questions (company_id, question_id, conversation_id, subject, question, status, answer, bill) VALUES ($1, 'q-bill', 'process:x', 'l1', 'What did this payment buy?', 'answered', 'I sent the bill', $2)", [companyId, bill]));
    await erase(owner(), remote, companyId, "chat", "member");
    expect(await files(companyId)).toContain(`company/${companyId}/receipts/${bill}`);
    expect(await files(companyId)).not.toContain(`company/${companyId}/receipts/${loose}`);
  });

  it("isn't done while something in it waits for a decision", async () => {
    const { companyId } = await busy();
    await owner().tx(companyId, (q) => q("UPDATE proposals SET status = 'PENDING' WHERE company_id = $1", [companyId]));
    await expect(erase(owner(), remote, companyId, "chat", "member")).rejects.toThrow(/Settle it first/);
    await expect(erase(owner(), remote, companyId, "no-such", "member")).rejects.toThrow(/no such conversation/);
  });

  it("a close: people's words go, its shape stays, and the case file says that something was erased", async () => {
    const { companyId, olive } = await busy();
    const asked = await askedToClose(companyId, olive);
    await expect(erase(owner(), remote, companyId, asked[0]!.conversation_id, "member")).rejects.toThrow(/still under way|waits/);
    for (const q of asked) await olive.post(`/api/v1/questions/${q.question_id}/answer`, { text: WORDS });
    const [p] = await eventually(() => rows<{ proposal_id: string; payload_hash: string; expires_at: Date }>(companyId, "SELECT * FROM proposals WHERE status = 'PENDING'"), (r) => r.length === 1);
    const link = await signLink(env.LINK_SECRET, { companyId, proposalId: p!.proposal_id, memberId: "rae", expiresAt: p!.expires_at.getTime() });
    await (await as(companyId, "rae")).form(`/approve/${link}`, { decision: "reject", note: WORDS, payloadHash: p!.payload_hash });
    await eventually(() => rows<{ status: string }>(companyId, "SELECT status FROM matters"), (r) => r[0]!.status === "sent_back");
    const shape = () => rows(companyId, "SELECT record_id, kind, origin, topic, happened_at, supersedes FROM case_records WHERE topic <> 'erasure' ORDER BY record_id");
    const before = await shape();
    expect((await everything(companyId)).case_records).toContain(WORDS);

    expect(await erase(owner(), remote, companyId, asked[0]!.conversation_id, "member")).toMatchObject({ done: true });
    expect(Object.entries(await everything(companyId)).filter(([, text]) => text.includes(WORDS)).map(([t]) => t)).toEqual([]);
    expect(await shape()).toEqual(before);
    expect(await rows(companyId, "SELECT kind, origin FROM case_records WHERE topic = 'erasure'")).toEqual([{ kind: "episode", origin: "observed" }]);
  });
});

describe("who can delete", () => {
  const call = async (body: object, secret = env.OPS_SECRET) => {
    const text = JSON.stringify(body);
    return exports.default.fetch("https://closebook.test/ops/erase", { method: "POST", headers: { "x-closebook-signature": await signOps(secret, text, Date.now()) }, body: text });
  };
  it("the ops key alone isn't enough: without a plan in the database nothing goes", async () => {
    const { companyId } = await busy();
    expect((await call({ companyId, erasureId: "er-1", step: "erase" })).status).toBe(404);
    expect((await call({ companyId, erasureId: "er-1", step: "erase" }, "x".repeat(32))).status).toBe(401);
    expect(await files(companyId)).toHaveLength(1);
  });
  it("the Worker's own login can't write a plan, or delete a record", async () => {
    const { companyId } = await busy();
    for (const sql of ["INSERT INTO erasures (company_id, erasure_id, scope, asked_by) VALUES (current_setting('app.company_id'), 'x', 'company', 'us')", "DELETE FROM entries", "DELETE FROM assignments", "DELETE FROM companies", "UPDATE erasures SET done_at = now()"]) await expect(rows(companyId, sql), sql).rejects.toThrow(/permission denied/);
  });
  it("a plan for one shop does nothing for another", async () => {
    const [a, b] = [await busy(), await busy()];
    await owner().tx(a.companyId, (q) => q("INSERT INTO erasures (company_id, erasure_id, scope, asked_by, plan) VALUES ($1, 'er-a', 'company', 'us', $2)", [a.companyId, JSON.stringify({ conversations: [], members: [], jobs: [], files: [] })]));
    expect((await call({ companyId: b.companyId, erasureId: "er-a", step: "erase" })).status).toBe(404);
    expect((await call({ companyId: a.companyId, erasureId: "er-a", step: "erase" })).status).toBe(200);
    expect(await files(b.companyId)).toHaveLength(1);
  });
});

describe("a photo is evidence", () => {
  it("one whose bytes no longer fit its fingerprint isn't shown", async () => {
    const { companyId } = await seed(demoShop());
    const id = await keepReceipt(env, companyId, "chat", photo(1));
    expect((await readReceipt(env, companyId, id))?.status).toBe(200);
    await env.RECEIPTS.put(`company/${companyId}/receipts/${id}`, photo(2).bytes, { httpMetadata: { contentType: "image/png" } });
    expect(await readReceipt(env, companyId, id)).toBeNull();
  });
});
