// Why: a shop's own software gets in with a key: for one shop, for what the key says, and until an owner ends it.
import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startClose } from "../../src/closing/start.ts";
import { connectorTools } from "../../src/tools/index.ts";
import { SCOPES } from "../../src/platform/keys.ts";
import { apiTools, openapi } from "../../src/platform/public-api.ts";
import { addWebhook, badAddress, net, sendWebhooks, signWebhook, webhookSecret } from "../../src/platform/webhooks.ts";
import { database } from "../../src/db.ts";
import { sendWaiting } from "../../src/channels/send.ts";
import { as, eventually } from "../people.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const NOV = "2026-11";
const open = async () => (await seed(demoShop())).companyId;
const make = async (companyId: string, scopes: string[], member = "olive") => {
  const body = new URLSearchParams([["do", "make"], ["name", "Till system"], ...scopes.map((s) => ["scope", s])]);
  const page = await (await as(companyId, member)).form("/keys", body as unknown as Record<string, string>);
  return { status: page.status, key: /cbk_[\w-]{43}/.exec(await page.text())?.[0] ?? "" };
};
const call = async (key: string, tool: string, body: unknown = {}, headers: Record<string, string> = {}) => {
  const r = await exports.default.fetch(`https://closebook.test/api/v1/tools/${tool}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  return { status: r.status, json: (await r.json()) as { text?: string; data?: unknown; error?: { code: string; message: string } } };
};

describe("a key", () => {
  it("reads its own shop's books, by the same tool as everyone, and can't be read again", async () => {
    const companyId = await open();
    const { key } = await make(companyId, ["books:read"]);
    const out = await call(key, "list_transactions", { period: NOV });
    expect(out.status).toBe(200);
    expect(JSON.stringify(out.json.data)).toContain("INV-104");
    expect(JSON.stringify(await rows(companyId, "SELECT * FROM api_keys"))).not.toContain(key.slice(4));
    expect(await (await (await as(companyId, "olive")).get("/keys")).text()).not.toContain(key);
    expect(await rows(companyId, "SELECT to_member FROM outbox WHERE kind = 'key'")).toEqual([{ to_member: "olive" }]);
  });

  it("does what its scopes say and no more, and a refusal names the key", async () => {
    const companyId = await open();
    const { key } = await make(companyId, ["books:read"]);
    expect(await call(key, "start_close", { period: NOV })).toMatchObject({ status: 403, json: { error: { code: "NOT_IN_CONTRACT" } } });
    expect(await rows(companyId, "SELECT 1 FROM matters")).toEqual([]);
    expect((await rows<{ contract: string }>(companyId, "SELECT contract FROM audit"))[0]!.contract).toMatch(/^key:/);
    const { key: starter } = await make(companyId, ["close:start"]);
    expect((await call(starter, "start_close", { period: NOV })).status).toBe(200);
    expect((await call(starter, "list_transactions", { period: NOV })).status).toBe(403);
  });

  it("never approves, records or answers, whatever scopes it has", async () => {
    const companyId = await open();
    const { key } = await make(companyId, Object.keys(SCOPES));
    const others = connectorTools.map((t) => t.name).filter((n) => !apiTools.some((t) => t.name === n));
    expect(others).toEqual(expect.arrayContaining(["record_expense", "answer_question", "approve_close", "decide_close"]));
    for (const name of others) expect((await call(key, name)).status).toBe(404);
  });

  it("stays in its shop, whatever the call names", async () => {
    const [mine, theirs] = [await open(), await open()];
    const { key } = await make(mine, Object.keys(SCOPES));
    expect((await call(key, "list_transactions", { period: NOV, companyId: theirs })).status).toBe(400);
    expect((await call(key, "start_close", { period: NOV }, { "x-company-id": theirs, cookie: "company=1" })).status).toBe(200);
    expect(await rows(theirs, "SELECT 1 FROM matters")).toEqual([]);
    const [job] = await rows<{ job_id: string }>(mine, "SELECT job_id FROM jobs");
    const { key: other } = await make(theirs, Object.keys(SCOPES));
    expect((await call(other, "get_job_status", { jobId: job!.job_id })).json).not.toHaveProperty("data.period");
  });

  it("is out at once when it is revoked, when its owner leaves, and when it was never one", async () => {
    const companyId = await open();
    const { key } = await make(companyId, ["books:read"]);
    const { key: second } = await make(companyId, ["books:read"]);
    const [row] = await rows<{ key_id: string }>(companyId, "SELECT key_id FROM api_keys ORDER BY made_at LIMIT 1");
    const theirs = await as(await open(), "olive");
    expect((await theirs.form("/keys", { do: "revoke", id: row!.key_id })).status).toBe(400); // another shop's owner
    expect((await call(key, "get_close_status", { period: NOV })).status).toBe(200);
    expect((await (await as(companyId, "olive")).form("/keys", { do: "revoke", id: row!.key_id })).status).toBe(303);
    expect((await call(key, "get_close_status", { period: NOV })).status).toBe(401);
    expect((await call(second, "get_close_status", { period: NOV })).status).toBe(200);
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'olive' AND company_id = $1", [companyId]));
    expect((await call(second, "get_close_status", { period: NOV })).status).toBe(401);
    for (const no of ["", "cbk_x", `cbk_${"a".repeat(43)}`]) expect((await call(no, "get_close_status")).status).toBe(401);
  });

  it("is made by an owner only, on our own page", async () => {
    const companyId = await open();
    for (const who of ["rae", "vic"]) expect(await make(companyId, ["books:read"], who)).toEqual({ status: 403, key: "" });
    expect((await (await as(companyId, "olive")).form("/keys", { do: "make", name: "x", scope: "books:read" }, { origin: "https://elsewhere.example" })).status).toBe(403);
    expect((await make(companyId, ["approve:all"])).key).toBe("");
    expect(await rows(companyId, "SELECT 1 FROM api_keys")).toEqual([]);
  });

  it("the database shows one key's row to one who has its hash, and nothing to one who hasn't", async () => {
    const companyId = await open();
    await make(companyId, ["books:read"]);
    const [{ key_hash: hash }] = (await rows<{ key_hash: string }>(companyId, "SELECT key_hash FROM api_keys")) as [{ key_hash: string }];
    const seen = (h: string) => appDb().tx("", async (q) => (await q("SELECT set_config('app.key_hash', $1, true)", [h]), q("SELECT 1 FROM api_keys")));
    expect(await seen(hash)).toHaveLength(1);
    expect(await seen("")).toHaveLength(0);
    expect(await seen("0".repeat(64))).toHaveLength(0);
  });

  it("the description names every tool a key reaches, and is made from the tools", async () => {
    const r = await exports.default.fetch("https://closebook.test/api/v1/openapi.json");
    const doc = (await r.json()) as ReturnType<typeof openapi>;
    expect(Object.keys(doc.paths)).toEqual(apiTools.map((t) => `/api/v1/tools/${t.name}`));
    expect(Object.values(SCOPES).flatMap((s) => [...s.may]).sort()).toEqual(apiTools.map((t) => t.name).sort());
    expect(JSON.stringify(doc)).not.toContain("companyId");
  });
});

describe("webhooks", () => {
  type Sent = { url: string; init: RequestInit & { headers: Record<string, string> } };
  let sent: Sent[] = [];
  let answers: (() => Response | Promise<Response>)[] = [];
  beforeEach(() => {
    [sent, answers] = [[], []];
    vi.spyOn(net, "fetch").mockImplementation(async (url, init) => { sent.push({ url, init: init as Sent["init"] }); return (answers.shift() ?? (() => new Response("ok")))(); });
  });
  afterEach(() => vi.restoreAllMocks());
  const to = (companyId: string) => sent.filter((s) => s.url.includes(companyId));
  const hook = (companyId: string) => appDb().tx(companyId, (q) => addWebhook(q, companyId, "olive", `https://till.example.com/${companyId}`)) as Promise<string>;
  const due = (companyId: string) => appDb().tx(companyId, (q) => q("UPDATE webhook_messages SET next_try_at = now()"));
  const leave = (companyId: string, id: string, webhookId: string, tries = 0) => appDb().tx(companyId, (q) => q("INSERT INTO webhook_messages (company_id, message_id, webhook_id, body, tries) VALUES ($1, $2, $3, '{}', $4)", [companyId, id, webhookId, tries]));

  it("tells this shop's address that its month moved, signed, with no record in it, and nobody else's", async () => {
    const [mine, theirs] = [await open(), await open()];
    const [id] = [await hook(mine), await hook(theirs)];
    await startClose(env, { companyId: mine, memberId: "olive", via: "direct" }, NOV);
    const [m] = await eventually(() => to(mine), (s) => s.length > 0);
    const body = String(m!.init.body);
    expect(JSON.parse(body)).toMatchObject({ type: "close.waiting_for_you", data: { period: NOV, questions: 2 } });
    for (const secret of ["CARD 4411", "80.00", "olive", "correlation"]) expect(body).not.toContain(secret);
    const h = m!.init.headers;
    const secret = await webhookSecret(env.EVENT_SECRET, mine, id);
    expect(h["webhook-signature"]).toBe(await signWebhook(secret, h["webhook-id"]!, Number(h["webhook-timestamp"]), body));
    expect(h["webhook-signature"]).not.toBe(await signWebhook(await webhookSecret(env.EVENT_SECRET, theirs, id), h["webhook-id"]!, Number(h["webhook-timestamp"]), body));
    expect(m!.init.redirect).toBe("manual");
    expect(to(theirs)).toEqual([]);
  });

  it("signs as Standard Webhooks describes", async () => {
    // The answer was worked out apart from our code, with Python.
    const [secret, id, at, body] = ["whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw", "msg_p5jXN8AQM9LWM0D4loKWxJek", 1614265330, '{"test": 2432232314}'];
    expect(await signWebhook(secret, id, at, body)).toBe("v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=");
  });

  it("tries again with the same ID when it fails or is sent elsewhere, and not after it worked", async () => {
    const companyId = await open();
    await leave(companyId, "e1", await hook(companyId));
    answers = [() => new Response("", { status: 500 }), () => new Response("", { status: 302, headers: { location: "http://10.0.0.1/" } }), () => { throw new TypeError("no route"); }];
    for (let i = 0; i < 6; i += 1) { await sendWebhooks(env, companyId); await sendWebhooks(env, companyId); await due(companyId); }
    expect(to(companyId).map((s) => s.init.headers["webhook-id"])).toEqual(["e1", "e1", "e1", "e1"]);
  });

  it("gives up in the end, and tells the owner", async () => {
    const companyId = await open();
    const id = await hook(companyId);
    await leave(companyId, "e1", id, 11);
    await leave(companyId, "e2", id);
    answers = Array.from({ length: 5 }, () => () => new Response("", { status: 500 }));
    await sendWebhooks(env, companyId);
    await due(companyId);
    const before = to(companyId).length;
    await sendWebhooks(env, companyId);
    expect(to(companyId)).toHaveLength(before);
    expect(await rows(companyId, "SELECT to_member FROM outbox WHERE kind = 'webhook'")).toEqual([{ to_member: "olive" }]);
    await sendWaiting(env, companyId);
  });

  it("stops with the owner who added it", async () => {
    const companyId = await open();
    await leave(companyId, "e1", await hook(companyId));
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE members SET role = 'viewer' WHERE member_id = 'olive' AND company_id = $1", [companyId]));
    await sendWebhooks(env, companyId);
    expect(to(companyId)).toEqual([]);
  });

  it("goes to public https names only", () => {
    const ours = "https://closebook.test";
    for (const no of ["http://a.example.com", "https://127.0.0.1", "https://2130706433", "https://0x7f.1", "https://[::1]/", "https://localhost", "https://db.internal", "https://a.example.com:8443", "https://u:p@a.example.com", "https://closebook.test/x", "https://router", "nonsense", "ftp://a.example.com"]) expect(badAddress(no, ours), no).not.toBeNull();
    expect(badAddress("https://hooks.example.com/a?b=c", ours)).toBeNull();
  });
});
