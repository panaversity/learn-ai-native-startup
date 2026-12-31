// Why: each finding of the security review, as the attack that showed it. The IDs are those in venture/docs/security-review.md.
import { env, exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import { sendWaiting } from "../../src/channels/send.ts";
import { confirmOf } from "../../src/confirm.ts";
import { database } from "../../src/db.ts";
import { openDoor } from "../../src/doors.ts";
import index from "../../src/index.ts";
import { signOps } from "../../src/ops.ts";
import { FORMS, callTool, rpc } from "../long-work/rpc.ts";
import { askAccess, authorize, connect, decide, HOST } from "../mcp/connect.ts";
import { deliver, letters, link, settle, text, to, withMeta } from "../meta.ts";
import { as, browser, eventually } from "../people.ts";
import { plan, resetPlan } from "../script.ts";
import { demoShop, goodClose, rows, seed } from "../seed.ts";

withMeta();
const NOV = "2026-11";
const change = (companyId: string, sql: string) => database(env.OWNER_URL).tx(companyId, (q) => q(sql));
const olive = (companyId: string) => ({ companyId, memberId: "olive", via: "agent" as const });
const shop = async () => {
  resetPlan([]);
  const { companyId } = await seed(demoShop());
  await change(companyId, "UPDATE members SET email = member_id || '@example.com'");
  return companyId;
};
const statusOf = async (companyId: string) => (await rows<{ status: string }>(companyId, "SELECT status FROM proposals"))[0]!.status;
/** A month that waits for Rae. */
async function toSign() {
  const companyId = await shop();
  const out = await openDoor(env).propose(olive(companyId), "close_month", goodClose, "k", { conversationId: "app:none" });
  return { companyId, proposalId: "proposalId" in out ? out.proposalId : "" };
}

describe("signing only on our page, as the founder decided", () => {
  it("no app may sign, not even one she let sign before, and the way to our page is shown", async () => {
    const { companyId, proposalId } = await toSign();
    const { access } = await authorize(companyId, "rae", { signs: true });
    const now = env as { SIGN_IN_CHAT: string };
    now.SIGN_IN_CHAT = "";
    try {
      const seen = await callTool(access, "review_close", { period: NOV });
      expect(seen.result._meta?.["closebook/screen"]).toBeUndefined(); // so the screen has no button to sign
      for (const abilities of [FORMS, {}]) expect((await callTool(access, "approve_close", { period: NOV, proposalId }, abilities)).result.content[0].text).toMatch(/APP_MAY_NOT_SIGN.*\/approve\//s);
      const rae = await as(companyId, "rae");
      const { html } = await decide(rae, (await askAccess(rae)).page, "allow", { signs: "yes" });
      expect(html).toContain("It can't sign a month");
      expect(html).not.toMatch(/name="signs"/);
      expect(await rows(companyId, "SELECT 1 FROM app_rights")).toHaveLength(1); // only the old one, and nothing new
      expect(await statusOf(companyId)).toBe("PENDING");
    } finally {
      now.SIGN_IN_CHAT = "on";
    }
  });
});

describe("F1: an AI app that signs a month alone", () => {
  const ticketOf = (r: { result?: any }) => r.result._meta?.["closebook/screen"]?.ticket;
  const yes = (requestState: string) => ({ requestState, inputResponses: { approve: { action: "accept", content: { decision: "approve" } } } });

  it("can't, by any of the three ways, unless the accountant allowed that app to sign", async () => {
    const { companyId, proposalId } = await toSign();
    const { access } = await authorize(companyId, "rae", { signs: false });
    const seen = await callTool(access, "review_close", { period: NOV });
    expect(ticketOf(seen)).toBeUndefined();
    expect(seen.result.content[0].text).toContain(`${HOST}/approve/`); // her own way stays open
    for (const abilities of [FORMS, {}]) {
      const { result } = await callTool(access, "approve_close", { period: NOV, proposalId }, abilities);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toMatch(/APP_MAY_NOT_SIGN.*own page/s);
    }
    // With a ticket and a seal that another of her apps was given.
    const other = (await authorize(companyId, "rae")).access;
    const ticket = ticketOf(await callTool(other, "review_close", { period: NOV }));
    expect(ticket).toBeTruthy();
    for (const decision of ["approve", "reject"]) expect((await callTool(access, "decide_close", { proposalId, decision, note: "", ticket })).result.isError).toBe(true);
    const { requestState } = (await callTool(other, "approve_close", { period: NOV, proposalId }, FORMS)).result;
    expect((await callTool(access, "approve_close", { period: NOV, proposalId }, FORMS, yes(requestState))).result.isError).toBe(true);
    // And below the tools, in case a later one forgets to ask.
    const tenant = { caller: { companyId, memberId: "rae", via: "agent" as const }, role: "reviewer" as const, company: "Made-up shop", currency: "USD" };
    const [p] = await rows<{ payload_hash: string }>(companyId, "SELECT payload_hash FROM proposals");
    expect(await confirmOf(env, tenant, { canAsk: true, maySign: false }).approve(proposalId, p!.payload_hash, "confirmed")).toMatchObject({ code: "APP_MAY_NOT_SIGN" });
    expect(await statusOf(companyId)).toBe("PENDING");
  });

  it("is told apart on the page where she connects it, and loses the right when she disconnects it", async () => {
    const { companyId, proposalId } = await toSign();
    const rae = await as(companyId, "rae");
    const { page, clientId } = await askAccess(rae);
    const { html } = await decide(rae, page, "allow", { signs: "yes" });
    expect(html).toMatch(/type="checkbox" name="signs"/);
    expect(html).not.toMatch(/checked/);
    expect(html).not.toContain("It can't approve anything");
    expect(await rows(companyId, "SELECT member_id FROM app_rights")).toEqual([{ member_id: "rae" }]);
    await rae.form("/disconnect", { clientId });
    expect(await rows(companyId, "SELECT 1 FROM app_rights")).toEqual([]);

    // An owner is offered no such thing, and can't ask for it.
    const owner = await as(companyId, "olive");
    const asked = await askAccess(owner);
    expect((await decide(owner, asked.page, "allow", { signs: "yes" })).html).not.toMatch(/name="signs"/);
    expect(await rows(companyId, "SELECT 1 FROM app_rights")).toEqual([]);
    expect(proposalId).toBeTruthy();
  });

  it("she gets an email each time an app signs for her, even with a linked number", async () => {
    const { companyId, proposalId } = await toSign();
    await link(companyId, "rae");
    const { access } = await authorize(companyId, "rae");
    const { requestState } = (await callTool(access, "approve_close", { period: NOV, proposalId }, FORMS)).result;
    expect((await callTool(access, "approve_close", { period: NOV, proposalId }, FORMS, yes(requestState))).result.structuredContent.status).toBe("APPROVED");
    const mine = () => letters.filter((l) => l.to === "rae@example.com" && /signed/i.test(l.subject));
    await eventually(mine, (l) => l.length > 0);
    expect(mine()).toMatchObject([{ text: expect.stringMatching(/2026-11.*wasn't you/s) }]);
  });

  it("the code to sign goes to her email, never to a phone", async () => {
    const { companyId, proposalId } = await toSign();
    const { number } = await link(companyId, "rae");
    const { access } = await authorize(companyId, "rae");
    expect((await callTool(access, "approve_close", { period: NOV, proposalId })).result.structuredContent.status).toBe("NEEDS_CODE");
    await eventually(() => letters.filter((l) => /code/i.test(l.subject)), (l) => l.length > 0);
    await settle();
    expect(letters.filter((l) => l.to === "rae@example.com" && /type this code/.test(l.text))).toHaveLength(1);
    expect(to(number)).toEqual([]);
  });
});

describe("F2: a false expense that nobody sees before they sign", () => {
  const record = async (companyId: string) => {
    await change(companyId, `INSERT INTO postings (company_id, idempotency_key, period) VALUES ('${companyId}', 'e1', '${NOV}')`);
    await change(companyId, `INSERT INTO entries VALUES ('${companyId}', 'e1', 0, '2026-11-25', 'supplies', 'cash', 42.50, 'USD', 'Metro Flour: cleaning cloths', NULL, NULL)`);
  };

  it("what was recorded during the month is on the list the accountant signs, on the page and in the app", async () => {
    const companyId = await shop();
    await record(companyId);
    const out = await openDoor(env).propose(olive(companyId), "close_month", goodClose, "k", { conversationId: "app:none" });
    expect(out).toMatchObject({ status: "PENDING" });
    const { data, text: shown } = await (await connect(companyId, "rae")).call("review_close", { period: NOV });
    expect(data.approval.booked).toEqual([{ date: "2026-11-25", what: "Metro Flour: cleaning cloths", from: "Cash", into: "Supplies", amount: "42.50 USD" }]);
    expect(await (await (await as(companyId, "rae")).get(new URL(data.url).pathname)).text()).toContain("Metro Flour: cleaning cloths");
    expect(shown).toContain("Recorded earlier: 1");
  });

  it("one that slips in after the accountant looked voids the signature", async () => {
    const { companyId, proposalId } = await toSign();
    const [p] = await rows<{ payload_hash: string }>(companyId, "SELECT payload_hash FROM proposals");
    await record(companyId);
    await openDoor(env).decide({ companyId, memberId: "rae", via: "direct" }, proposalId, "approve", p!.payload_hash);
    expect(await openDoor(env).execute(olive(companyId), proposalId)).toMatchObject({ status: "INVALIDATED" });
    expect(await rows(companyId, "SELECT 1 FROM statements WHERE closed_at IS NOT NULL")).toEqual([]);
  });
});

describe("F3: a phone in the wrong hands", () => {
  it("is cut off from the home page, without the phone", async () => {
    const companyId = await shop();
    const { number, person } = await link(companyId, "olive");
    expect(await (await person.get("/")).text()).toMatch(/action="\/unlink"/);
    expect((await person.form("/unlink", {})).status).toBe(303);
    resetPlan([{ text: "still here" }]);
    await deliver(number, text("what did we spend?"));
    await eventually(() => to(number), (s) => s.length > 0);
    expect(plan.modelCalls).toBe(0);
  });

  it("the member hears by email that a number was linked to them", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    const mine = () => letters.filter((l) => l.to === "olive@example.com");
    await eventually(mine, (l) => l.length > 0);
    expect(mine()).toMatchObject([{ text: expect.stringContaining(number.slice(-4)) }]);
    expect(mine()[0]!.text).not.toContain(number);
  });

  it("all other sign-ins can be ended at once", async () => {
    const companyId = await shop();
    // Somebody of their own: the other test files use Olive at the same moment, and she would be signed out there too.
    const someone = `someone-${crypto.randomUUID()}`;
    await change(companyId, `INSERT INTO members VALUES ('${companyId}', '${someone}', 'owner')`);
    const [here, thief] = [await as(companyId, someone), await as(companyId, someone)];
    expect((await thief.get("/api/v1/me")).status).toBe(200);
    expect((await here.form("/sign-out-everywhere", {})).headers.get("location")).toBe("/sign-in");
    expect((await thief.get("/api/v1/me")).status).toBe(401);
  });
});

describe("F4: an old message sent again", () => {
  it("does nothing if it was written before the number was linked", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    resetPlan([{ text: "done" }]);
    const hourAgo = Date.now() - 3_600_000;
    await deliver(number, text("record 40 for Metro"), { at: hourAgo });
    await deliver(number, text("STOP"), { at: hourAgo });
    await settle();
    expect(plan.modelCalls).toBe(0);
    expect(await rows(companyId, "SELECT 1 FROM whatsapp_links")).toHaveLength(1);
  });
});

describe("F5: a stranger's link in our voice", () => {
  it("a link in a bank reference can't be clicked in the question we send, and ours can", async () => {
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    const bodies = ["The bank calls it \"PAY https://evil.example/x or evil-shop.com/login or www.bad.example\".", "Send it here: https://closebook.test/receipt/abc.def", "Go to https://closebook.test.evil.example/receipt/abc.def", "See https://closebook.test/api/auth/oauth2/authorize?client_id=evil or https://closebook.test/connect", "Recorded: 42.50 USD, on 2026-11-25."];
    for (const [i, body] of bodies.entries()) await change(companyId, `INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ('${companyId}', 'm${i}', 'olive', 'reply', 'x', '${body}')`);
    await sendWaiting(env, companyId);
    const said = to(number).map((s) => s.text!.body).join("\n");
    expect(said).not.toMatch(/https?:\/\/(?!closebook\.test\/receipt\/abc\.def)/);
    expect(said).not.toMatch(/evil-shop\.com|www\.bad|evil\.example/);
    expect(said).toContain("https://closebook.test/receipt/abc.def");
    expect(said).toContain("42.50 USD, on 2026-11-25.");
  });

  it("a shop's name can't put a link into the invitation we send to a stranger", async () => {
    const companyId = await shop();
    const olive = await as(companyId, "olive");
    await olive.form("/company", { name: "Your account is locked, see https://evil.example/login", currency: "USD" });
    expect((await olive.form("/invite", { email: `victim-${crypto.randomUUID()}@example.com`, role: "viewer" })).status).toBe(303);
    const invitation = letters.find((l) => l.to.startsWith("victim-"))!;
    expect(invitation.text).toContain("/invitation/");
    expect(invitation.text).not.toContain("https://evil.example");
  });
});

describe("F6: a request too large to hold", () => {
  it("is refused before it is read, with or without a length", async () => {
    const big = new Uint8Array(3_200_000).fill(97);
    const stream = () => new ReadableStream({ start(c) { for (let i = 0; i < 4; i += 1) c.enqueue(big.slice(0, 1_000_000)); c.close(); } });
    for (const path of ["/channels/whatsapp", "/events/any/bank-feed", "/sign-in", "/mcp"]) {
      for (const body of [big, stream()]) expect((await exports.default.fetch(new Request(HOST + path, { method: "POST", body, duplex: "half" } as RequestInit))).status, path).toBe(413);
    }
  });
});

describe("F7 and F8: what an error gives away", () => {
  const SECRET = "15550001111 https://closebook.test/approve/token relation";

  it("an AI app gets a reference, and nothing from inside", async () => {
    const { client } = await connect(await shop(), "olive");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const spy = vi.spyOn(Object.getPrototypeOf(env.RECEIPTS), "get").mockRejectedValue(new Error(SECRET));
    const out = await client.callTool({ name: "record_expense", arguments: { receiptId: `up-${crypto.randomUUID()}`, supplier: "A", date: "2026-11-25", amount: "1.00", currency: "USD", tax: null, what: "cloths", paidFrom: "cash" } });
    spy.mockRestore();
    expect(out.isError).toBe(true);
    expect(JSON.stringify(out)).not.toContain("1555000");
    expect(JSON.stringify(out)).toMatch(/reference/i);
  });

  it("a log line names the error and where it was, never what it says", async () => {
    const lines: unknown[][] = [];
    vi.spyOn(console, "error").mockImplementation((...line) => void lines.push(line));
    const companyId = await shop();
    const { number } = await link(companyId, "olive");
    await eventually(() => letters.length, (n) => n > 0); // so that no other sender is at work
    await change(companyId, `INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ('${companyId}', 'm1', 'olive', 'reply', 'x', 'hi')`);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(Object.assign(new Error(`can't reach ${number}`), { code: "E1" }));
    await sendWaiting(env, companyId);
    const written = lines.map((l) => l.map((x) => (x instanceof Error ? `${x.stack} ${JSON.stringify(x)}` : String(x))).join(" ")).join("\n");
    expect(written).toContain("m1");
    expect(written).toContain("E1");
    expect(written).not.toContain(number);
  });
});

describe("F9: the lab door", () => {
  it("is gone from the product, on any address", async () => {
    expect((await index.fetch(new Request(`${HOST}/lab/pi/demo-bakery`, { method: "POST", body: "How much?" }) as never, env, {} as ExecutionContext)).status).toBe(404);
  });
});

describe("F10: an app that never stops calling", () => {
  it("is told to wait, and other people aren't", async () => {
    const companyId = await shop();
    const [{ access }, { access: other }] = [await authorize(companyId, "olive"), await authorize(companyId, "vic")];
    const statuses: number[] = [];
    // Its minute may turn over halfway, so this goes on for up to twice the limit.
    for (let i = 0; i < 20 && !statuses.includes(429); i += 1) statuses.push(...(await Promise.all(Array.from({ length: 25 }, () => rpc(access, "tools/list")))).map((r) => r.status));
    expect(statuses[0]).toBe(200);
    expect(statuses).toContain(429);
    expect((await rpc(other, "tools/list")).status).toBe(200);
  }, 60_000);
});

describe("F11: stopping everything in a hurry", () => {
  const send = async (body: object, signature?: string) => {
    const raw = JSON.stringify(body);
    return browser().post("/ops/switch", body, { "x-closebook-signature": signature ?? (await signOps(env.OPS_SECRET, raw, Date.now())) });
  };

  it("one signed call stops new work for everyone, and another starts it again", async () => {
    const companyId = await shop();
    const { call } = await connect(companyId, "olive");
    expect((await send({ whom: "all", stop: true })).status).toBe(200);
    try {
      expect((await call("start_close", { period: NOV })).summary).toContain("STOPPED");
      expect((await call("answer_question", { questionId: "q", answer: "x" })).summary).toContain("STOPPED");
      expect((await call("get_close_status", { period: NOV })).isError).toBe(false); // looking does no harm
    } finally {
      expect((await send({ whom: "all", stop: false })).status).toBe(200);
    }
    expect((await call("start_close", { period: NOV })).data.started).toBe(true);
  });

  it("needs our signature, made just now, for exactly this", async () => {
    const body = { whom: "all", stop: true };
    const old = await signOps(env.OPS_SECRET, JSON.stringify(body), Date.now() - 600_000);
    const forOther = await signOps(env.OPS_SECRET, JSON.stringify({ whom: "x", stop: true }), Date.now());
    for (const bad of ["", "t=1,v1=00", old, forOther, await signOps("a-wrong-secret-that-is-long-enough-012345", JSON.stringify(body), Date.now())]) expect((await send(body, bad)).status).toBe(401);
    expect(await env.COORDINATOR.getByName("closebook").paused("anyone")).toBe(false);
  });

  it("all shops together have a budget too, so many new shops can't spend without end", async () => {
    const c = env.COORDINATOR.getByName(`budget-${crypto.randomUUID()}`);
    const outcomes: string[] = [];
    for (let i = 0; i < 12; i += 1) outcomes.push(await c.spend(`shop-${i}`, 1_000));
    expect(outcomes[0]).toBe("ok");
    expect(outcomes.at(-1)).toBe("over_budget");
  });
});

describe("F12: a file that isn't what it says", () => {
  it("a web page sent as a photo is refused, and not kept", async () => {
    const companyId = await shop();
    const { call } = await connect(companyId, "olive");
    const { data } = await call("record_expense", { receiptId: null, supplier: null, date: null, amount: null, currency: null, tax: null, what: null, paidFrom: null });
    const body = new FormData();
    body.set("photo", new File(["<script>alert(1)</script>"], "receipt.png", { type: "image/png" }));
    expect((await (await as(companyId, "olive")).upload(new URL(data.uploadUrl).pathname, body)).status).toBe(400);
    expect((await env.RECEIPTS.list({ prefix: `company/${companyId}/receipts/` })).objects).toEqual([]);
  });
});

describe("F13: answers a browser may keep", () => {
  it("every answer says not to keep it, not to guess its type, and to use HTTPS only", async () => {
    const person = await as(await shop(), "olive");
    for (const path of ["/api/v1/me", "/", "/nothing-here", "/sign-in"]) {
      const { headers } = await person.get(path);
      expect(headers.get("cache-control"), path).toContain("no-store");
      expect(headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(headers.get("strict-transport-security"), path).toMatch(/max-age=\d{7,}/);
    }
  });
});
