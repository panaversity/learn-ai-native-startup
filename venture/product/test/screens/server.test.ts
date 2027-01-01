// Why: what the server gives a screen, and what it takes from one. A click is only a tool call.
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { database } from "../../src/db.ts";
import { signLink } from "../../src/links.ts";
import { BUDGET } from "../../src/screens/view.ts";
import { as, eventually } from "../people.ts";
import { demoShop, goodClose, line, rows, seed, type Shop } from "../seed.ts";
import { connect } from "../mcp/connect.ts";
import { openDoor } from "../../src/doors.ts";

const NOV = "2026-11";
const URI = "ui://closebook/review.html";
const count = (text: string) => new TextEncoder().encode(text).length;

/** A shop whose close waits for the owner. */
async function asking(over: Partial<Shop> = {}) {
  const shop = await seed(demoShop("native-neon", over));
  const owner = await connect(shop.companyId, "olive");
  await owner.call("start_close", { period: NOV });
  const list = () => owner.call("list_open_questions");
  const { data } = await eventually(list, (r) => r.data.questions.length === 2);
  return { shop, owner, list, questions: data.questions as { id: string; about: string }[] };
}
/** A shop whose close waits for the accountant. */
async function waiting() {
  const { shop, owner, questions } = await asking();
  for (const q of questions) await owner.call("answer_question", { questionId: q.id, answer: "cleaning cloths" });
  await eventually(() => rows(shop.companyId, "SELECT 1 FROM proposals"), (r) => r.length === 1);
  const accountant = await connect(shop.companyId, "rae");
  const open = async () => (await accountant.client.callTool({ name: "review_close", arguments: { period: NOV } })) as { structuredContent: any; _meta: any; content: { text: string }[] };
  const status = async () => (await rows<{ status: string }>(shop.companyId, "SELECT status FROM proposals"))[0]!.status;
  return { shop, owner, accountant, open, status };
}

describe("the screen", () => {
  it("is one self-contained page that two tools open, and that asks for nothing from outside", async () => {
    const { client } = await connect((await seed(demoShop())).companyId, "olive");
    const { tools } = await client.listTools();
    const ui = (name: string) => (tools.find((t) => t.name === name)!._meta as any)?.ui;
    for (const name of ["list_open_questions", "review_close"]) expect(ui(name).resourceUri).toBe(URI);
    for (const name of ["save_review_draft", "decide_close"]) expect(ui(name).visibility).toEqual(["app"]);
    const [page] = (await client.readResource({ uri: URI })).contents as { mimeType: string; text: string; _meta?: any }[];
    expect(page!.mimeType).toBe("text/html;profile=mcp-app");
    expect(page!.text).not.toMatch(/<(script|link|img)[^>]+(src|href)=/i);
    expect(page!._meta?.ui?.csp?.connectDomains ?? []).toEqual([]);
  });

  it("the text answer says all the screen shows, and how to do the same without it", async () => {
    const { owner, questions } = await asking();
    const asked = await owner.call("list_open_questions");
    for (const q of questions) expect(asked.text).toContain(q.id);
    expect(asked.text).toContain("CARD 4411");
    expect(asked.summary).toContain("answer_question");
    const { open } = await waiting();
    const month = await open();
    const text = month.content.map((c) => c.text).join("\n");
    expect(month.content[0]!.text).toMatch(/\/approve\//);
    for (const row of [...month.structuredContent.approval.entries, ...month.structuredContent.approval.openLines]) for (const value of Object.values(row)) expect(text).toContain(JSON.stringify(value));
  });
});

describe("suggestions", () => {
  it("come from what the owner said before about the same bank text, with the reason, or there is none", async () => {
    const shop = await seed(demoShop());
    await database(env.OWNER_URL).tx(shop.companyId, async (q) => {
      await q("INSERT INTO bank_lines VALUES ($1, 'old', '2026-10', '2026-10-20', '9.00', 'USD', 'out', 'CARD 4411', false)", [shop.companyId]);
      await q("INSERT INTO questions (company_id, question_id, subject, conversation_id, question, status, answer) VALUES ($1, 'q-old', 'old', 'process:x', 'What?', 'answered', 'cleaning cloths')", [shop.companyId]);
    });
    const owner = await connect(shop.companyId, "olive");
    await owner.call("start_close", { period: NOV });
    const { data } = await eventually(() => owner.call("list_open_questions"), (r) => r.data.questions.length === 2);
    const by = (about: string) => data.questions.find((q: { about: string }) => q.about === about);
    expect(by("b3").suggestion).toMatchObject({ answer: "cleaning cloths", why: expect.stringContaining("2026-10-20") });
    expect(by("b2").suggestion).toBeNull();
  });
});

describe("a half-finished review", () => {
  it("is kept for this person in this shop, and goes on in another app", async () => {
    const { shop, owner, questions } = await asking();
    const [first, second] = questions;
    await owner.call("save_review_draft", { questionId: first!.id, choice: "change", text: "a new kettle" });
    await owner.call("save_review_draft", { questionId: second!.id, choice: "unknown", text: null });
    await owner.call("save_review_draft", { questionId: second!.id, choice: null, text: null }); // changed their mind
    const drafts = async (c: { call: typeof owner.call }) => Object.fromEntries((await c.call("list_open_questions")).data.questions.map((q: any) => [q.id, q.draft]));
    const other = await connect(shop.companyId, "olive"); // another AI app, another sign-in
    expect(await drafts(other)).toEqual({ [first!.id]: { choice: "change", text: "a new kettle" }, [second!.id]: null });
    expect(await rows(shop.companyId, "SELECT 1 FROM questions WHERE status = 'answered'")).toEqual([]); // a draft is no answer

    const accountant = await connect(shop.companyId, "rae");
    expect(Object.values(await drafts(accountant))).toEqual([null, null]);
    await other.call("answer_question", { questionId: first!.id, answer: "a new kettle" });
    expect(await env.REVIEW_DRAFTS.getByName(`org:${shop.companyId}:user:olive`).load()).toEqual({});
  });

  it("can't be saved for another shop's question, another person, or by the wrong role", async () => {
    const [mine, theirs] = [await asking(), await asking()];
    const draft = { questionId: theirs.questions[0]!.id, choice: "unknown", text: null };
    expect((await mine.owner.call("save_review_draft", draft)).isError).toBe(true);
    expect((await mine.owner.call("save_review_draft", { ...draft, questionId: mine.questions[0]!.id, memberId: "rae" })).isError).toBe(true);
    expect((await (await connect(mine.shop.companyId, "vic")).call("save_review_draft", { ...draft, questionId: mine.questions[0]!.id })).text).toContain("NOT_PERMITTED");
    expect(await env.REVIEW_DRAFTS.getByName(`org:${mine.shop.companyId}:user:olive`).load()).toEqual({});
    expect(JSON.stringify((await mine.list()).data)).not.toContain(theirs.shop.companyId);
  });
});

describe("approving from the screen", () => {
  it("signs exactly what was shown, as the accountant, and says that it came from a screen", async () => {
    const { shop, accountant, open, status } = await waiting();
    const month = await open();
    const { ticket } = month._meta["closebook/screen"];
    expect(JSON.stringify([month.content, month.structuredContent])).not.toContain(ticket); // the model never gets it
    const { proposalId } = month.structuredContent.approval;
    expect((await accountant.call("decide_close", { proposalId, decision: "approve", note: "", minutes: 25, ticket })).data).toMatchObject({ status: "APPROVED" });
    expect(await rows(shop.companyId, "SELECT outcome, review_minutes FROM usage WHERE part = 'review'")).toEqual([{ outcome: "accepted", review_minutes: 25 }]);
    await eventually(() => rows(shop.companyId, "SELECT 1 FROM statements WHERE closed_at IS NOT NULL"), (r) => r.length === 1);
    expect(await eventually(status, (s) => s === "COMMITTED")).toBe("COMMITTED");
    expect(await rows(shop.companyId, "SELECT via, member_id FROM audit WHERE kind = 'transition' AND member_id = 'rae'")).toEqual([{ via: "screen", member_id: "rae" }]);
    expect((await accountant.call("decide_close", { proposalId, decision: "reject", note: "", ticket })).text).toContain("ALREADY_DECIDED");
  });

  it("can send it back with a note", async () => {
    const { shop, accountant, open } = await waiting();
    const month = await open();
    await accountant.call("decide_close", { proposalId: month.structuredContent.approval.proposalId, decision: "reject", note: "b2 is rent", ticket: month._meta["closebook/screen"].ticket });
    expect(await eventually(() => rows(shop.companyId, "SELECT status FROM matters"), (r) => r[0]!.status === "sent_back")).toEqual([{ status: "sent_back" }]);
  });

  it("is refused without the ticket, with a made-up, old, borrowed or changed one, and for the wrong role", async () => {
    const { shop, owner, accountant, open, status } = await waiting();
    const month = await open();
    const { proposalId } = month.structuredContent.approval;
    const { ticket } = month._meta["closebook/screen"];
    const [p] = await rows<{ payload_hash: string }>(shop.companyId, "SELECT payload_hash FROM proposals");
    const good = { companyId: shop.companyId, memberId: "rae", proposalId, payloadHash: p!.payload_hash, ticketUntil: Date.now() + 60_000 };
    const approve = (c: typeof owner, t?: string) => c.call("decide_close", { proposalId, decision: "approve", note: "", ...(t && { ticket: t }) });
    const viewer = await connect(shop.companyId, "vic");
    for (const c of [viewer, owner]) expect((await approve(c, ticket)).text).toContain("NOT_PERMITTED");
    const page = new URL(month.structuredContent.url).pathname.split("/").at(-1)!; // the link for our page isn't a ticket
    const signed = (change: object) => signLink(env.LINK_SECRET, { ...good, ...change });
    for (const bad of [undefined, "x.y", page, `${ticket.slice(0, -3)}AAA`, await signed({ ticketUntil: Date.now() - 1 }), await signed({ memberId: "olive" }), await signed({ companyId: "other" }), await signed({ proposalId: "prop-other" }), await signed({ payloadHash: "0" })]) {
      expect((await approve(accountant, bad)).isError, String(bad).slice(0, 20)).toBe(true);
    }
    expect(await status()).toBe("PENDING");
    // And a ticket opens nothing else.
    expect((await (await as(shop.companyId, "rae")).get(`/approve/${ticket}`)).status).toBe(403);
    expect((await approve(accountant, await signed({}))).isError).toBe(false); // so each one above failed for its one difference
  });

  it("another shop's accountant gets neither the data nor a decision", async () => {
    const [a, b] = [await waiting(), await waiting()];
    const month = await b.open();
    const out = await a.accountant.call("decide_close", { proposalId: month.structuredContent.approval.proposalId, decision: "approve", note: "", ticket: month._meta["closebook/screen"].ticket });
    expect(out.isError).toBe(true);
    expect(await b.status()).toBe("PENDING");
    expect(JSON.stringify(await a.open())).not.toContain(b.shop.companyId);
  });
});

describe("size", () => {
  it("never passes the budget, and a month that doesn't fit can't be signed on the screen", async () => {
    const lines = Array.from({ length: 300 }, (_, i) => line(`b${i}`, "2026-11-10", "out", "1.00", "x"));
    const shop = await seed(demoShop("native-neon", { lines, documents: [], statement: { period: NOV, opening: "1000.00", closing: "700.00", currency: "USD" } }));
    const entries = lines.map((l) => ({ date: "2026-11-10", debit: "supplies", credit: "bank", money: l.money, description: `${l.bankId} ${"é".repeat(200)}`, bankId: l.bankId }));
    const out = await openDoor(env).propose({ companyId: shop.companyId, memberId: "olive", via: "agent" }, "close_month", { period: NOV, entries, openLines: [] }, "k", { conversationId: "c" });
    expect(out.status).toBe("PENDING");
    const { client } = await connect(shop.companyId, "rae");
    const month = (await client.callTool({ name: "review_close", arguments: { period: NOV } })) as any;
    expect(count(JSON.stringify(month.structuredContent))).toBeLessThanOrEqual(BUDGET);
    expect(month.structuredContent.approval).toMatchObject({ entryCount: 300 });
    expect(month.structuredContent.approval.leftOut).toBeGreaterThan(0);
    expect(month._meta?.["closebook/screen"]?.ticket).toBeUndefined();
    expect(month.content[0].text).toMatch(/too long/);
  });

  it("many long questions stay within it too, and say how many are missing", async () => {
    const shop = await seed(demoShop());
    await database(env.OWNER_URL).tx(shop.companyId, async (q) => {
      for (let i = 0; i < 150; i += 1) await q("INSERT INTO questions (company_id, question_id, subject, conversation_id, question) VALUES ($1, $2, $2, 'process:x', $3)", [shop.companyId, `q${i}`, "é".repeat(200)]);
    });
    const { data } = await (await connect(shop.companyId, "olive")).call("list_open_questions");
    expect(count(JSON.stringify(data))).toBeLessThanOrEqual(BUDGET);
    expect(data.questions.length + data.more).toBe(150);
    expect(data.more).toBeGreaterThan(0);
  });
});

describe("the page behind an approval link", () => {
  it("shows the same component, without a script, and nothing in a record is run", async () => {
    const TRICK = `<img src=x onerror="alert(1)"><script>alert(2)</script>`;
    const shop = await seed(demoShop());
    const out = await openDoor(env).propose({ companyId: shop.companyId, memberId: "olive", via: "agent" }, "close_month", { ...goodClose, openLines: [{ bankId: "b3", why: TRICK }] }, "k", { conversationId: "c" });
    if (out.status !== "PENDING") throw new Error(out.status);
    const { approvalUrl } = await import("../../src/channels/send.ts");
    const url = new URL(await approvalUrl(env, shop.companyId, "rae", out.proposalId, new Date(out.expiresAt)));
    const response = await (await as(shop.companyId, "rae")).get(url.pathname);
    const html = await response.text();
    expect(html).toContain('data-review="approval"');
    expect(html).toContain("Closing 2026-11");
    expect(html).toContain("&lt;script&gt;alert(2)");
    expect(html).not.toMatch(/<script|<img/i);
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    const { client } = await connect(shop.companyId, "rae");
    expect(((await client.readResource({ uri: URI })).contents[0] as { text: string }).text).toContain("data-review");
    void exports;
  });
});
