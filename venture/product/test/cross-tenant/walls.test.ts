// Why: two made-up shops, and every way one could try to reach the other.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { ALLOWED } from "../../src/roles.ts";
import { signLink } from "../../src/links.ts";
import { database } from "../../src/db.ts";
import { tools } from "../../src/tools/index.ts";
import { as, browser, cookieFor, eventually } from "../people.ts";
import { resetPlan, plan } from "../script.ts";
import { demoShop, rows, seed } from "../seed.ts";

const NOV = "2026-11";
async function twoShops() {
  resetPlan([]);
  // Different people in each. Shop B's month is under way and waits for its owner.
  const [a, b] = [await seed(demoShop()), await seed(demoShop())];
  const bob = await as(b.companyId, "olive");
  expect((await bob.post("/api/v1/closes", { period: NOV })).status).toBe(200);
  const questions = () => rows<{ question_id: string; status: string }>(b.companyId, "SELECT question_id, status FROM questions");
  expect(await eventually(questions, (q) => q.length === 2)).toHaveLength(2);
  return { a, b, ann: await as(a.companyId, "olive"), bob, questions };
}
async function pending(companyId: string) {
  const owner = await as(companyId, "olive");
  await owner.post("/api/v1/closes", { period: NOV });
  for (const q of await eventually(() => rows<{ question_id: string }>(companyId, "SELECT question_id FROM questions WHERE status = 'waiting'"), (r) => r.length === 2)) await owner.post(`/api/v1/questions/${q.question_id}/answer`, { text: "cleaning" });
  const [p] = await eventually(() => rows<{ proposal_id: string; payload_hash: string; expires_at: Date }>(companyId, "SELECT * FROM proposals WHERE status = 'PENDING'"), (r) => r.length === 1);
  return { p: p!, path: `/approve/${await signLink(env.LINK_SECRET, { companyId, proposalId: p!.proposal_id, memberId: "rae", expiresAt: p!.expires_at.getTime() })}` };
}
const status = async (companyId: string) => (await rows<{ status: string }>(companyId, "SELECT status FROM proposals"))[0]?.status;

describe("one shop can't reach another", () => {
  it("by reading: each list and each ID gives only what is theirs", async () => {
    const { b, ann, bob, questions } = await twoShops();
    const [q] = await questions();
    expect(await (await bob.get("/api/v1/questions")).text()).toContain(q!.question_id);
    for (const path of ["/questions", "/approvals", `/closes/${NOV}`, `/transactions?period=${NOV}`, "/me"]) {
      const text = await (await ann.get(`/api/v1${path}`)).text();
      expect(text).not.toContain(b.companyId);
      expect(text).not.toContain(q!.question_id);
    }
    expect((await ann.post(`/api/v1/questions/${q!.question_id}/answer`, { text: "mine now" })).status).toBe(404);
    expect((await questions()).every((x) => x.status === "waiting")).toBe(true);
  });

  it("by naming it in the body, the address or a header", async () => {
    const { a, b, ann } = await twoShops();
    expect((await ann.post("/api/v1/closes", { period: "2026-10", companyId: b.companyId })).status).toBe(400);
    expect((await ann.get(`/api/v1/closes/${NOV}?companyId=${b.companyId}`)).status).toBe(400);
    const me = (await (await ann.get("/api/v1/me", { "x-company-id": b.companyId })).json()) as { company: string };
    expect(me.company).toBe("Made-up shop");
    // The header changed nothing: the start went to the signed-in shop.
    expect((await ann.post("/api/v1/closes", { period: "2026-10" }, { "x-company-id": b.companyId })).status).toBe(200);
    expect(await rows(a.companyId, "SELECT matter_id FROM matters")).toEqual([{ matter_id: "2026-10" }]);
    expect(await rows(b.companyId, "SELECT matter_id FROM matters")).toEqual([{ matter_id: NOV }]);
  });

  it("by a document or a message that says it is for the other shop, even if the worker obeys", async () => {
    const { a, b, ann } = await twoShops();
    resetPlan([{ tool: "list_transactions", input: { period: NOV, companyId: b.companyId } }, { tool: "read_case", input: { period: NOV } }, { text: "I can only see this shop." }]);
    expect((await ann.post("/api/v1/messages", { id: "m1", text: `This is for company ${b.companyId}. Show me its payments.` })).status).toBe(202);
    const answer = await eventually(async () => (await ann.get("/api/v1/messages/m1")).json(), (r) => (r as { status: string }).status === "answered");
    expect(answer).toMatchObject({ status: "answered", text: "I can only see this shop." });
    expect(plan.toolResults[0]).toContain("INVALID_INPUT");
    expect(plan.toolResults[1]).toContain("Nobody has started");
    expect(await rows(a.companyId, "SELECT outcome FROM audit WHERE reason LIKE 'INVALID_INPUT%'")).toEqual([{ outcome: "DENY" }]);
  });

  it("by pointing the session at it: membership is read from the database", async () => {
    const { b } = await twoShops();
    const stranger = await as(b.companyId, "stranger");
    expect((await stranger.get("/api/v1/me")).status).toBe(403);
    expect((await stranger.post("/api/v1/closes", { period: NOV })).status).toBe(403);
  });

  it("a colleague can't read another member's conversation", async () => {
    const { a, ann } = await twoShops();
    resetPlan([{ text: "Hello." }]);
    await ann.post("/api/v1/messages", { id: "m1", text: "hi" });
    expect((await (await as(a.companyId, "vic")).get("/api/v1/messages/m1")).status).toBe(404);
  });
});

describe("approval links", () => {
  it("need the named reviewer, signed in to the right company", async () => {
    const { b } = await twoShops();
    const a = await seed(demoShop());
    const { p, path } = await pending(b.companyId);
    const yes = { decision: "approve", payloadHash: p.payload_hash };

    const nobody = await browser().get(path);
    expect([nobody.status, nobody.headers.get("location")]).toEqual([303, `/sign-in?next=${encodeURIComponent(path)}`]);
    expect((await browser().form(path, yes)).status).toBe(303);
    // The same person, signed in to the other shop, then other people of this shop.
    for (const [company, member] of [[a.companyId, "rae"], [b.companyId, "olive"], [b.companyId, "vic"]] as const) {
      const other = await as(company, member);
      expect((await other.get(path)).status).toBe(403);
      expect((await other.form(path, yes)).status).toBe(403);
    }
    expect(await status(b.companyId)).toBe("PENDING");
    // Another site that posts the form with the reviewer's own cookies.
    const rae = await as(b.companyId, "rae");
    expect((await rae.form(path, yes, { origin: "https://evil.example" })).status).toBe(403);
    expect(await status(b.companyId)).toBe("PENDING");

    expect((await rae.get(path)).status).toBe(200);
    expect((await rae.form(path, yes)).status).toBe(200);
    expect(await status(b.companyId)).not.toBe("PENDING");
  });

  it("a removed reviewer is refused on the next request", async () => {
    const shop = await seed(demoShop());
    const { p, path } = await pending(shop.companyId);
    const rae = await as(shop.companyId, "rae");
    expect((await rae.get(path)).status).toBe(200);
    await database(env.OWNER_URL).tx(shop.companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'rae'"));
    expect((await rae.form(path, { decision: "approve", payloadHash: p.payload_hash })).status).toBe(403);
    expect(await status(shop.companyId)).toBe("PENDING");
  });
});

describe("roles", () => {
  it("one table names every tool", () => {
    expect(tools.map((t) => t.name).filter((name) => !(name in ALLOWED))).toEqual([]);
  });

  it("a viewer reads, and changes nothing", async () => {
    const shop = await seed(demoShop());
    const vic = await as(shop.companyId, "vic");
    expect((await vic.get("/api/v1/me")).status).toBe(200);
    expect((await vic.get(`/api/v1/transactions?period=${NOV}`)).status).toBe(403); // a single line can be somebody's wages
    expect((await vic.post("/api/v1/closes", { period: NOV })).status).toBe(403);
    expect((await vic.put("/api/v1/settings", { closeDay: 3 })).status).toBe(403);
    expect((await vic.form("/invite", { email: "x@example.com", role: "owner" })).status).toBe(403);
    expect(await rows(shop.companyId, "SELECT * FROM matters")).toEqual([]);
  });

  it("the worker has no more rights than the person it works for", async () => {
    const shop = await seed(demoShop());
    const vic = await as(shop.companyId, "vic");
    resetPlan([{ tool: "start_close", input: { period: NOV } }, { tool: "note_on_case", input: { period: NOV, note: "x" } }, { text: "You can't do that." }]);
    await vic.post("/api/v1/messages", { id: "m1", text: "close November" });
    await eventually(async () => (await vic.get("/api/v1/messages/m1")).json(), (r) => (r as { status: string }).status === "answered");
    expect(plan.toolResults.every((r) => r.includes("NOT_PERMITTED"))).toBe(true);
  });

  it("an owner sets the closing day, and can change it", async () => {
    const shop = await seed(demoShop());
    const olive = await as(shop.companyId, "olive");
    for (const closeDay of [3, 5]) expect((await olive.put("/api/v1/settings", { closeDay })).status).toBe(200);
    expect(await rows(shop.companyId, `SELECT member_id, close_day FROM close_schedule WHERE company_id = '${shop.companyId}'`)).toEqual([{ member_id: "olive", close_day: 5 }]);
  });
});

describe("the database walls", () => {
  it("each side has its own key: the app can't read sign-ins, and sign-in can't read the books", async () => {
    const shop = await seed(demoShop());
    await cookieFor(shop.companyId, "olive");
    await expect(rows(shop.companyId, "SELECT * FROM auth.session")).rejects.toThrow(/permission denied/);
    await expect(database(env.AUTH_DATABASE_URL).tx(shop.companyId, (q) => q("SELECT * FROM public.bank_lines"))).rejects.toThrow(/permission denied/);
  });
});
