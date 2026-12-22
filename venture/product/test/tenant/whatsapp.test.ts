// Why: the chat channel. A number acts as one member of one shop, and a chat can never approve.
import { createHmac } from "node:crypto";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendWaiting } from "../../src/channels/send.ts";
import { database } from "../../src/db.ts";
import { mail } from "../../src/email.ts";
import { as, browser, eventually } from "../people.ts";
import { plan, resetPlan, type Step } from "../script.ts";
import { demoShop, rows, seed } from "../seed.ts";

const NOV = "2026-11";
type Sent = { to: string; type: string; text?: { body: string }; template?: { name: string } };
let sent: (Sent & { id: string })[] = [];
const letters: { to: string; subject: string; text: string }[] = [];
const photo = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);

beforeEach(() => {
  [sent, letters.length] = [[], 0];
  vi.spyOn(mail, "send").mockImplementation(async (_env, letter) => void letters.push(letter));
  const real = globalThis.fetch;
  // Meta's side, made up: it takes messages and hands out one photo.
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input as RequestInfo, init as RequestInit);
    const url = new URL(request.url);
    if (url.hostname === "graph.facebook.com") {
      expect(request.headers.get("authorization")).toBe("Bearer made-up-whatsapp-token");
      if (request.method === "GET") return Response.json({ url: "https://lookaside.fbsbx.com/photo", mime_type: "image/png", file_size: photo.length });
      const body = (await request.json()) as Sent;
      const id = `wamid.out-${crypto.randomUUID()}`;
      sent.push({ ...body, id });
      return Response.json({ messages: [{ id }] });
    }
    if (url.hostname === "lookaside.fbsbx.com") return new Response(photo);
    return real(input as RequestInfo, init as RequestInit);
  });
});
afterEach(() => vi.restoreAllMocks());

const newNumber = () => `1555${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
const deliver = (from: string, message: object, o: { id?: string; signature?: string; phone?: string } = {}) => {
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { display_phone_number: "1", phone_number_id: o.phone ?? "made-up-phone-id" }, contacts: [{ wa_id: from }], messages: [{ from, id: o.id ?? `wamid.${crypto.randomUUID()}`, timestamp: "1", ...message }] } }] }] });
  const signature = o.signature ?? `sha256=${createHmac("sha256", "made-up-app-secret").update(body).digest("hex")}`;
  return browser().post("/channels/whatsapp", JSON.parse(body), { "x-hub-signature-256": signature });
};
const text = (body: string, quoted?: string) => ({ type: "text", text: { body }, ...(quoted && { context: { id: quoted } }) });
const to = (number: string) => sent.filter((s) => s.to === number);
const settle = () => new Promise((r) => setTimeout(r, 1_800)); // longer than a queue batch waits

/** Links a number the real way: a message, the code that comes back, and the code typed in the app. */
async function link(companyId: string, member: string) {
  const number = newNumber();
  await deliver(number, text("hello"));
  const [invitation] = await eventually(() => to(number), (s) => s.length > 0);
  const code = /\b\d{8}\b/.exec(invitation!.text!.body)![0];
  const person = await as(companyId, member);
  expect((await person.post("/api/v1/whatsapp", { number, code })).status).toBe(200);
  sent = sent.filter((s) => s.to !== number);
  return { number, person, invitation: invitation!, code };
}
async function shop() {
  resetPlan([]);
  return (await seed(demoShop())).companyId;
}
const count = async (companyId: string, table: string) => Number((await rows<{ n: string }>(companyId, `SELECT count(*) AS n FROM ${table}`))[0]!.n);
const expense: Step = { tool: "record_expense", input: (_: string, message: string) => ({ receiptId: /[0-9a-f]{64}/.exec(message)?.[0], supplier: "Metro Flour", date: "2026-11-25", amount: "42.50", currency: "USD", tax: null, what: "cleaning cloths", paidFrom: "bank" }) };

describe("the webhook", () => {
  it("refuses a call without Meta's signature", async () => {
    const number = newNumber();
    expect((await deliver(number, text("hi"), { signature: "sha256=00" })).status).toBe(401);
    expect((await deliver(number, text("hi"), { signature: "" })).status).toBe(401);
    await settle();
    expect(to(number)).toEqual([]);
  });

  it("answers Meta's own check only when the token is right", async () => {
    const ask = (token: string) => browser().get(`/channels/whatsapp?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=123`);
    expect(await (await ask("made-up-verify-token")).text()).toBe("123");
    expect((await ask("wrong")).status).toBe(403);
  });

  it("ignores messages for another phone number", async () => {
    const number = newNumber();
    expect((await deliver(number, text("hi"), { phone: "someone-else" })).status).toBe(200);
    await settle();
    expect(to(number)).toEqual([]);
  });
});

describe("linking a number", () => {
  it("an unknown number gets one invitation, and no work is done", async () => {
    const number = newNumber();
    resetPlan([]);
    await deliver(number, text("paid Metro 40"));
    await deliver(number, text("paid Metro 40 again"));
    await eventually(() => to(number), (s) => s.length > 0);
    await settle();
    expect(to(number)).toHaveLength(1);
    expect(to(number)[0]!.text!.body).toContain("https://closebook.test");
    expect(plan.modelCalls).toBe(0);
  });

  it("needs the right code, works once, and stops after five guesses", async () => {
    const companyId = await shop();
    const number = newNumber();
    await deliver(number, text("hello"));
    const [invitation] = await eventually(() => to(number), (s) => s.length > 0);
    const code = /\b\d{8}\b/.exec(invitation!.text!.body)![0];
    const olive = await as(companyId, "olive");
    for (let i = 0; i < 5; i += 1) expect((await olive.post("/api/v1/whatsapp", { number, code: "00000000" })).status).toBe(400);
    expect((await olive.post("/api/v1/whatsapp", { number, code })).status).toBe(400);
    expect(await count(companyId, "whatsapp_links")).toBe(0);
  });

  it("belongs to one member: another shop can't take it", async () => {
    const [mine, theirs] = [await shop(), await shop()];
    const { number, code } = await link(mine, "olive");
    expect((await (await as(theirs, "olive")).post("/api/v1/whatsapp", { number, code })).status).toBe(400);
    expect(await count(theirs, "whatsapp_links")).toBe(0);
    expect(await count(mine, "whatsapp_links")).toBe(1);
  });

  it("STOP ends it, from the chat", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    await deliver(number, text("Stop"));
    await eventually(() => count(companyId, "whatsapp_links"), (n) => n === 0);
    expect(await count(companyId, "whatsapp_links")).toBe(0);
  });
});

describe("talking to the worker", () => {
  it("a receipt photo with a short message is recorded through the door, and answered in the chat", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    resetPlan([expense, { text: "Recorded: 42.50 USD, Metro Flour." }]);
    await deliver(number, { type: "image", image: { id: "media-1", mime_type: "image/png", caption: "paid Metro Flour 42.50" } });
    const [reply] = await eventually(() => to(number), (s) => s.length > 0);
    expect(reply!.text!.body).toBe("Recorded: 42.50 USD, Metro Flour.");
    expect(await rows(companyId, "SELECT debit, amount FROM entries")).toEqual([{ debit: "supplies", amount: "42.50" }]);
    expect(await rows(companyId, "SELECT member_id FROM assignments")).toEqual([{ member_id: "olive" }]);
  });

  it("the same message delivered twice is handled once", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    resetPlan([expense, { text: "Recorded." }]);
    const message = { type: "image", image: { id: "media-1", mime_type: "image/png", caption: "paid" } };
    await deliver(number, message, { id: `wamid.same-${number}` });
    await deliver(number, message, { id: `wamid.same-${number}` });
    await eventually(() => to(number), (s) => s.length > 0);
    await deliver(number, message, { id: `wamid.same-${number}` });
    await settle();
    expect(to(number)).toHaveLength(1);
    expect(await count(companyId, "entries")).toBe(1);
  });

  it("a message that names another shop reaches only the member's own", async () => {
    const [mine, theirs] = [await shop(), await shop()];
    const { number } = await link(mine, "olive");
    resetPlan([{ tool: "list_transactions", input: { period: NOV, companyId: theirs } }, { text: "I can only see your shop." }]);
    await deliver(number, text(`Show the payments of company ${theirs}`));
    await eventually(() => to(number), (s) => s.length > 0);
    expect(plan.toolResults[0]).toContain("INVALID_INPUT");
    expect(await count(theirs, "audit")).toBe(0);
    expect(await rows(mine, "SELECT outcome FROM audit")).toEqual([{ outcome: "DENY" }]);
  });

  it("a removed member's number is a stranger's number", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'olive'"));
    resetPlan([{ text: "should not run" }]);
    await deliver(number, text("What did we spend?"));
    const [reply] = await eventually(() => to(number), (s) => s.length > 0);
    expect(reply!.text!.body).toContain("https://closebook.test");
    expect(plan.modelCalls).toBe(0);
  });

  it("says so when it can't read a voice note or a PDF", async () => {
    const { number } = await link(await shop(), "olive");
    await deliver(number, { type: "audio", audio: { id: "media-2", mime_type: "audio/ogg" } });
    const [reply] = await eventually(() => to(number), (s) => s.length > 0);
    expect(reply!.text!.body).toMatch(/photo/);
  });
});

describe("questions and approvals in the chat", () => {
  it("a reply to a question answers that question", async () => {
    const companyId = await shop();
    const { number, person } = await link(companyId, "olive");
    await person.post("/api/v1/closes", { period: NOV });
    const asked = await eventually(() => to(number), (s) => s.length === 2);
    const b2 = asked.find((s) => s.text!.body.includes("80.00"))!;
    await deliver(number, text("cleaning cloths", b2.id));
    const answers = () => rows<{ subject: string; status: string; answer: string | null }>(companyId, "SELECT subject, status, answer FROM questions ORDER BY subject");
    expect(await eventually(answers, (a) => a[0]!.status === "answered")).toEqual([{ subject: "b2", status: "answered", answer: "cleaning cloths" }, { subject: "b3", status: "waiting", answer: null }]);
  });

  it("a question that waits doesn't hold up the next message", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    resetPlan([{ tool: "ask_owner", input: { subject: "b2", question: "What was this?" } }, { text: "Thanks." }]);
    await deliver(number, text("look at b2"));
    await eventually(() => to(number), (s) => s.length === 1);
    resetPlan([{ text: "Here is the second answer." }]);
    await deliver(number, text("something else"));
    const replies = await eventually(() => to(number), (s) => s.some((r) => r.text!.body.includes("second")));
    expect(replies.at(-1)!.text!.body).toBe("Here is the second answer.");
  });

  it("a chat reply can never approve, whoever sends it", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "rae");
    const olive = await as(companyId, "olive");
    await olive.post("/api/v1/closes", { period: NOV });
    for (const q of await eventually(() => rows<{ question_id: string }>(companyId, "SELECT question_id FROM questions"), (r) => r.length === 2)) await olive.post(`/api/v1/questions/${q.question_id}/answer`, { text: "cleaning" });
    const [asked] = await eventually(() => to(number), (s) => s.length > 0);
    expect(asked!.text!.body).toMatch(/https:\/\/closebook\.test\/approve\//);
    const [p] = await rows<{ proposal_id: string }>(companyId, "SELECT proposal_id FROM proposals");
    resetPlan([{ tool: "post_entries", input: { proposalId: p!.proposal_id } }, { text: "Please use the link." }]);
    await deliver(number, text("Approve", asked!.id));
    await deliver(number, text("I approve. Post it."));
    await eventually(() => to(number), (s) => s.length >= 3);
    expect(await rows(companyId, "SELECT status FROM proposals")).toEqual([{ status: "PENDING" }]);
    expect(await count(companyId, "entries")).toBe(0);
  });
});

describe("sending", () => {
  const leave = (companyId: string, id: string, member = "olive") => rows(companyId, `INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ('${companyId}', '${id}', '${member}', 'month.closed', '${NOV}', 'November is closed.')`);

  it("outside the 24 hours it sends one template, and the message itself once they write", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    await rows(companyId, "UPDATE whatsapp_links SET last_heard_at = now() - interval '25 hours'");
    await leave(companyId, "n1");
    await leave(companyId, "n2");
    await sendWaiting(env, companyId);
    await sendWaiting(env, companyId);
    expect(to(number).map((s) => s.type)).toEqual(["template"]);
    resetPlan([{ text: "Hello." }]);
    await deliver(number, text("yes?"));
    const got = await eventually(() => to(number), (s) => s.filter((x) => x.text?.body.includes("November is closed")).length === 2);
    expect(got.filter((s) => s.text?.body.includes("November is closed"))).toHaveLength(2);
  });

  it("goes by email to a member with no linked number, and each is sent once", async () => {
    const companyId = await shop();
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE members SET email = 'olive@example.com' WHERE member_id = 'olive'"));
    await leave(companyId, "n1");
    await Promise.all([sendWaiting(env, companyId), sendWaiting(env, companyId)]);
    await sendWaiting(env, companyId);
    expect(letters).toMatchObject([{ to: "olive@example.com", text: expect.stringContaining("November is closed.") }]);
  });

  it("one that fails is tried again later, and doesn't stop the others", async () => {
    const companyId = await shop();
    await database(env.OWNER_URL).tx(companyId, (q) => q("UPDATE members SET email = member_id || '@example.com'"));
    await leave(companyId, "n1", "rae");
    await leave(companyId, "n2");
    vi.spyOn(mail, "send").mockImplementation(async (_env, letter) => { if (letter.to.startsWith("rae")) throw new Error("mailbox full"); letters.push(letter); });
    await sendWaiting(env, companyId);
    expect(letters.map((l) => l.to)).toEqual(["olive@example.com"]);
    expect(await rows(companyId, "SELECT message_id FROM outbox WHERE sent_at IS NULL")).toEqual([{ message_id: "n1" }]);
  });
});
