// Why: an owner, and later an auditor, asks who got in and who changed what. These lines must be there whichever way
// it happened, can't be changed, and are nobody else's. And old data goes when the founder said so, and never before.
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { noteAccess } from "../../src/access-log.ts";
import { askForReview } from "../../src/access.ts";
import { database } from "../../src/db.ts";
import { oldConversations } from "../../src/deletion/old-conversations.ts";
import { signOps } from "../../src/ops.ts";
import { expire, expireSignIns } from "../../src/retention.ts";
import { letSign } from "../../src/app-rights.ts";
import { as } from "../people.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const owner = () => database(env.OWNER_URL);
const shop = async () => (await seed(demoShop())).companyId;
type Line = { actor: string; action: string; about: string; detail: string };
const log = async (companyId: string) => rows<Line>(companyId, "SELECT actor, action, about, detail FROM access_log WHERE company_id <> 'all' ORDER BY log_id");
const later = (companyId: string, sql: string) => owner().tx(companyId, (q) => q(sql));
const lastMonth = (companyId: string) => later(companyId, `INSERT INTO access_log (company_id, at, actor, action) VALUES ('${companyId}', now() - interval '40 days', 'olive', 'signed_in')`);

describe("the access log", () => {
  it("notes a sign-in for the shop it opened, and tells no other shop", async () => {
    const [a, b] = [await shop(), await shop()];
    await as(a, "rae");
    expect(await log(a)).toContainEqual({ actor: "rae", action: "signed_in", about: "rae", detail: "" });
    expect((await log(b)).filter((l) => l.action === "signed_in")).toEqual([]);
  });
  it("notes keys, addresses, feeds, workers and documents, with the person who did it", async () => {
    const id = await shop();
    const olive = await as(id, "olive");
    await olive.form("/keys", { do: "make", name: "canary-till", scope: "books:read" });
    const key = (await log(id)).find((l) => l.action === "key_made")!;
    expect(key.actor).toBe("olive");
    await olive.form("/keys", { do: "revoke", id: key.about });
    await olive.form("/keys", { do: "feed" });
    await olive.form("/keys", { do: "feed-off" });
    await olive.form("/keys", { do: "worker", name: "bookkeeper", status: "suspended" });
    await olive.form("/documents", { name: "Policy", text: "Lunch is never paid." });
    const [doc] = await rows<{ document_id: string }>(id, "SELECT document_id FROM documents");
    await olive.form("/documents", { remove: doc!.document_id });
    const lines = await log(id);
    for (const action of ["key_ended", "connection_made", "connection_ended", "worker_suspended", "document_deleted"]) expect(lines.find((l) => l.action === action)?.actor, action).toBe("olive");
    expect(JSON.stringify(lines)).not.toContain("canary-till");
  });
  it("notes a change of role, a member who left, and an app that may sign, also when it was done past our pages", async () => {
    const id = await shop();
    await later(id, "UPDATE members SET role = 'owner' WHERE member_id = 'rae'");
    await later(id, "UPDATE members SET active = false WHERE member_id = 'rae'");
    await letSign(env, { companyId: id, memberId: "olive", clientId: "app-1" }, true);
    expect(await log(id)).toEqual(expect.arrayContaining([
      { actor: "", action: "role_changed", about: "rae", detail: "reviewer to owner" }, { actor: "", action: "member_left", about: "rae", detail: "owner" }, { actor: "olive", action: "app_may_sign", about: "app-1", detail: "" }]));
  });
  it("notes our own emergency stop, for one shop and for all", async () => {
    const id = await shop();
    const press = async (whom: string, stop: boolean) => {
      const [body, at] = [JSON.stringify({ whom, stop }), Date.now()];
      return (await exports.default.fetch("https://closebook.test/ops/switch", { method: "POST", headers: { "x-closebook-signature": await signOps(env.OPS_SECRET!, body, at) }, body })).json();
    };
    expect(await press(id, true)).toEqual({ whom: id, stopped: true, noted: true });
    await press(id, false);
    expect((await log(id)).filter((l) => l.actor === "us").map((l) => l.action)).toEqual(["work_stopped", "work_resumed"]);
    await press("all", true);
    await press("all", false);
    expect((await rows(id, "SELECT 1 FROM access_log WHERE company_id = 'all' AND action = 'work_stopped'")).length).toBeGreaterThan(0);
  });
  it("can't be changed, emptied, backdated or written into another shop's by the Worker", async () => {
    const [a, b] = [await shop(), await shop()];
    for (const sql of ["UPDATE access_log SET actor = 'x'", "DELETE FROM access_log", `INSERT INTO access_log (company_id, at, actor, action) VALUES ('${a}', '2020-01-01', 'x', 'x')`, `SELECT note_access('${b}', 'x', 'x', '', '')`, "UPDATE retention SET keep_days = 30"]) await expect(appDb().tx(a, (q) => q(sql)), sql).rejects.toThrow(/permission denied/);
    await expect(appDb().tx(a, (q) => noteAccess(q, b, "x", "x"))).rejects.toThrow(/row-level security/);
    await expect(appDb().tx(a, (q) => noteAccess(q, "all", "x", "x"))).rejects.toThrow(/row-level security/);
  });
});

describe("the owner's page", () => {
  it("is for the owner, and shows only this shop's lines", async () => {
    const [a, b] = [await shop(), await shop()];
    await appDb().tx(b, (q) => noteAccess(q, b, "olive", "invited", "", "canary-neighbour"));
    await appDb().tx(a, (q) => noteAccess(q, a, "olive", "invited", "", "<b>canary-ours</b>"));
    const text = await (await (await as(a, "olive")).get("/access")).text();
    expect(text).toContain("canary-ours");
    expect(text).not.toContain("<b>canary");
    expect(text).not.toContain("canary-neighbour");
    expect((await (await as(a, "rae")).get("/access")).status).toBe(403);
    expect((await (await as(null, "rae")).get("/access")).status).toBe(403);
    expect(await rows(a, "SELECT 1 FROM audit WHERE operation = 'read_access' AND member_id = 'rae'")).toHaveLength(1);
  });
});

describe("the monthly review", () => {
  it("asks each owner once a month, and not in the month a shop began", async () => {
    const id = await shop();
    expect(await askForReview(env, id)).toBe(false);
    await lastMonth(id);
    expect([await askForReview(env, id), await askForReview(env, id)]).toEqual([true, false]);
    const asked = await rows<{ to_member: string; body: string }>(id, "SELECT to_member, body FROM outbox WHERE kind = 'access-review'");
    expect(asked.map((m) => m.to_member)).toEqual(["olive"]);
    expect(asked[0]!.body).toContain("1 as owner, 1 as reviewer");
    expect(asked[0]!.body).not.toContain("@");
  });
  it("confirms only the list the owner saw", async () => {
    const id = await shop();
    await lastMonth(id);
    await askForReview(env, id);
    const olive = await as(id, "olive");
    const mark = async () => /name="mark" value="(\w+)"/.exec(await (await olive.get("/access")).text())?.[1] ?? "";
    const old = await mark();
    await later(id, `INSERT INTO members (company_id, member_id, role) VALUES ('${id}', 'victor', 'viewer')`);
    expect((await olive.form("/access", { mark: old })).status).toBe(409);
    expect((await (await as(id, "rae")).form("/access", { mark: await mark() })).status).toBe(403);
    expect((await olive.form("/access", { mark: await mark() })).status).toBe(303);
    const [r] = await rows<{ confirmed_by: string; seen: { people: { id: string }[] } }>(id, "SELECT confirmed_by, seen FROM access_reviews");
    expect([r!.confirmed_by, r!.seen.people.some((p) => p.id === "victor")]).toEqual(["olive", true]);
    expect(await mark()).toBe("");
  });
});

/** What the founder decided on 2026-12-31. Migration 026 writes it down. */
const PERIODS = { access_log: 365, conversations: 90, feedback: 90, messages: 90, sign_ins: 30 };
const asDecided = () => owner().tx("", async (q) => { for (const [name, days] of Object.entries(PERIODS)) await q("UPDATE retention SET keep_days = $2 WHERE data_class = $1", [name, days]); });

describe("keeping data only as long as was decided", () => {
  it("starts with the founder's periods", async () => {
    const now = await owner().tx("", (q) => q<{ data_class: string; keep_days: number }>("SELECT data_class, keep_days FROM retention"));
    expect(Object.fromEntries(now.map((r) => [r.data_class, r.keep_days]))).toEqual(PERIODS);
  });


  it("deletes nothing until somebody decides, and then only what is too old, in this shop", async () => {
    const [a, b] = [await shop(), await shop()];
    for (const id of [a, b]) await later(id, `INSERT INTO feedback (company_id, at, kind, role, body) VALUES ('${id}', now() - interval '61 days', 'bug', 'owner', 'old'), ('${id}', now() - interval '59 days', 'bug', 'owner', 'young');
      INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body, sent_at) VALUES ('${id}', 'old', 'olive', 'reply', '', 'canary', now() - interval '61 days'), ('${id}', 'unsent', 'olive', 'reply', '', 'canary', NULL);
      INSERT INTO access_log (company_id, at, actor, action) VALUES ('${id}', now() - interval '61 days', 'olive', 'signed_in');
      INSERT INTO assignments (company_id, assignment_id, conversation_id, member_id, request, created_at) VALUES ('${id}', 'o', 'old-chat', 'olive', 'x', now() - interval '61 days'), ('${id}', 'p', 'used-again', 'olive', 'x', now() - interval '61 days'), ('${id}', 'q', 'used-again', 'olive', 'x', now())`);
    const [stale, live] = [crypto.randomUUID(), crypto.randomUUID()];
    await (await as(a, "olive")).get("/");
    await later("", `INSERT INTO auth.session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ('${stale}', '${stale}', 'olive', now() - interval '61 days', now(), now()), ('${live}', '${live}', 'olive', now() + interval '1 day', now(), now())`);
    const look = async (id: string) => ({
      feedback: (await rows<{ body: string }>(id, "SELECT body FROM feedback ORDER BY at")).map((r) => r.body), outbox: (await rows<{ body: string }>(id, "SELECT body FROM outbox WHERE message_id IN ('old', 'unsent') ORDER BY message_id")).map((r) => r.body),
      log: (await rows(id, "SELECT 1 FROM access_log WHERE company_id <> 'all' AND at < now() - interval '60 days'")).length });
    const before = await look(a);
    await later("", "UPDATE retention SET keep_days = NULL");
    await expire(env, a);
    await expireSignIns(env);
    expect(await look(a)).toEqual(before);
    expect(await oldConversations(owner(), a)).toEqual([]);

    await later("", "UPDATE retention SET keep_days = 60");
    try {
      await expire(env, a);
      await expireSignIns(env);
      expect(await look(a)).toEqual({ feedback: ["young"], outbox: ["[expired]", "canary"], log: 0 });
      // The proof: what went and how many, and never what it said.
      expect((await rows<{ about: string; detail: string }>(a, "SELECT about, detail FROM access_log WHERE action = 'expired' ORDER BY about"))).toEqual([{ about: "feedback", detail: "1 deleted" }, { about: "messages", detail: "1 deleted" }]);
      expect(await look(b)).toEqual(before);
      expect(await oldConversations(owner(), a)).toEqual(["old-chat"]);
      expect((await owner().tx("", (q) => q<{ id: string }>("SELECT id FROM auth.session WHERE id = ANY($1)", [[stale, live]]))).map((s) => s.id)).toEqual([live]);
    } finally { await asDecided(); }
    await expect(later("", "UPDATE retention SET keep_days = 3")).rejects.toThrow(/check constraint/);
  });
});
