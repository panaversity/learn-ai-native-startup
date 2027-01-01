// Why: the owner sends the bill of a payment, or says there is none, and the accountant sees which.
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { openDoor } from "../../src/doors.ts";
import { signLink } from "../../src/links.ts";
import { keepReceipt } from "../../src/receipts.ts";
import { connect } from "../mcp/connect.ts";
import { cookieFor, eventually } from "../people.ts";
import { demoShop, rows, seed } from "../seed.ts";

const NOV = "2026-11";
const photo = (n: number) => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n, 2, 3, 4, 5, 6, 7, 8, 9])], "bill.jpg", { type: "image/jpeg" });
const visit = async (companyId: string, who: string, path: string, init: RequestInit = {}) =>
  exports.default.fetch(new URL(path, "https://closebook.test").href, { redirect: "manual", ...init, headers: { cookie: await cookieFor(companyId, who) } });
const send = (companyId: string, who: string, url: string, file: File, what = "") => {
  const body = new FormData();
  body.set("photo", file);
  body.set("what", what);
  return visit(companyId, who, new URL(url).pathname, { method: "POST", body });
};

async function asking() {
  const { companyId } = await seed(demoShop("native-neon"));
  const owner = await connect(companyId, "olive");
  await owner.call("start_close", { period: NOV });
  const { data } = await eventually(() => owner.call("list_open_questions"), (r) => r.data.questions.length === 2);
  const [first, second] = data.questions as { id: string; about: string; billWanted: boolean }[];
  return { companyId, owner, first: first!, second: second! };
}
const link = async (owner: Awaited<ReturnType<typeof connect>>, questionId: string) => (await owner.call("send_bill", { questionId })).data.url as string;

describe("the bill of a payment", () => {
  it("a photo alone answers the question, and the accountant sees it beside the one that has none", async () => {
    const { companyId, owner, first, second } = await asking();
    expect(first.billWanted).toBe(true);
    expect((await send(companyId, "olive", await link(owner, first.id), photo(1))).status).toBe(200);
    expect((await owner.call("list_open_questions")).data.questions.map((q: { id: string }) => q.id)).toEqual([second.id]);
    await owner.call("answer_question", { questionId: second.id, answer: "shelves" });
    const [proposal] = await eventually(() => rows<{ payload: any }>(companyId, "SELECT payload FROM proposals"), (r) => r.length === 1);
    const why = Object.fromEntries(proposal!.payload.posting.openLines.map((l: { bankId: string; why: string }) => [l.bankId, l.why]));
    expect(why[first.about]).toContain("The bill is here");
    expect(why[second.about]).toContain("No bill");

    const list = await (await visit(companyId, "rae", `/bills?month=${NOV}`)).text();
    expect(list).toContain("shelves");
    expect(list.match(/\/bills\/photo\?q=/g)).toHaveLength(1);
    const seen = await visit(companyId, "rae", `/bills/photo?q=${encodeURIComponent(first.id)}`);
    expect(seen.headers.get("content-type")).toBe("image/jpeg");
    expect(new Uint8Array(await seen.arrayBuffer())[4]).toBe(1);
  });

  it("the owner may add what it was for, and a sent bill is never offered as next month's answer", async () => {
    const { companyId, owner, first, second } = await asking();
    await send(companyId, "olive", await link(owner, first.id), photo(1), "cleaning cloths");
    await send(companyId, "olive", await link(owner, second.id), photo(2));
    const said = await rows<{ answer: string }>(companyId, "SELECT answer FROM questions ORDER BY answer = 'cleaning cloths' DESC");
    expect(said.map((s) => s.answer)).toEqual(["cleaning cloths", "I sent the bill"]);
  });

  it("one link takes one photo, only while the question waits, and only a photo", async () => {
    const { companyId, owner, first } = await asking();
    const [url, spare] = [await link(owner, first.id), await link(owner, first.id)];
    expect((await send(companyId, "olive", url, new File(["x"], "x.html", { type: "text/html" }))).status).toBe(400);
    expect((await send(companyId, "olive", url, photo(1))).status).toBe(200);
    expect((await send(companyId, "olive", spare, photo(2))).status).toBe(409);
    expect((await owner.call("send_bill", { questionId: first.id })).isError).toBe(true);
    expect((await visit(companyId, "olive", `/bills/photo?q=${encodeURIComponent(first.id)}`).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)[4]))).toBe(1);
  });

  it("our own home page asks for it too, only for money that went out", async () => {
    const { companyId, first } = await asking();
    expect((await (await visit(companyId, "olive", "/")).text()).match(/action="\/bill"/g)).toHaveLength(2);
    const press = (who: string, question: string) => visit(companyId, who, "/bill", { method: "POST", body: new URLSearchParams({ question }) });
    const sent = await press("olive", first.id);
    expect(sent.status).toBe(303);
    expect((await send(companyId, "olive", new URL(sent.headers.get("location")!, "https://closebook.test").href, photo(3))).status).toBe(200);
    expect((await press("olive", first.id)).status).toBe(409);
    expect((await press("rae", first.id)).status).toBe(403);
  });

  it("the accountant opens the photo behind each expense recorded in the chat, and another shop can't", async () => {
    const [mine, theirs] = [(await seed(demoShop("native-neon"))).companyId, (await seed(demoShop("native-neon"))).companyId];
    const receiptId = await keepReceipt(env, mine, "c1", { mimeType: "image/jpeg", bytes: new Uint8Array(await photo(9).arrayBuffer()) });
    const caller = { companyId: mine, memberId: "olive", via: "agent" as const };
    const out = await openDoor(env).propose(caller, "record_expense", { receiptId, supplier: "Metro Flour", date: "2026-11-25", money: { amount: "12.50", currency: "USD" }, what: "cleaning cloths", paidFrom: "cash" }, "k1", { conversationId: "c1" });
    if (!("proposalId" in out)) throw new Error(JSON.stringify(out));
    if (out.status === "PENDING") {
      const [p] = await rows<{ payload_hash: string }>(mine, "SELECT payload_hash FROM proposals");
      await openDoor(env).decide({ companyId: mine, memberId: "rae", via: "direct" }, out.proposalId, "approve", p!.payload_hash);
    }
    expect(await openDoor(env).execute(caller, out.proposalId)).toMatchObject({ status: "COMMITTED" });

    const page = await (await visit(mine, "rae", `/bills?month=${NOV}`)).text();
    expect(page).toMatch(/Metro Flour.*12\.50 USD.*Cash/s);
    const address = page.match(/\/bills\/photo\?r=[0-9a-f]{64}/)![0];
    expect(new Uint8Array(await (await visit(mine, "rae", address)).arrayBuffer())[4]).toBe(9);
    expect((await visit(theirs, "rae", address)).status).toBe(404);
    expect(await (await visit(theirs, "rae", `/bills?month=${NOV}`)).text()).not.toContain("Metro Flour");
    expect((await visit(mine, "vic", address)).status).toBe(403);
  });

  it("another shop and the wrong role get no link, no list and no photo", async () => {
    const [mine, theirs] = [await asking(), await asking()];
    await send(theirs.companyId, "olive", await link(theirs.owner, theirs.first.id), photo(7));
    expect((await mine.owner.call("send_bill", { questionId: theirs.second.id })).isError).toBe(true);
    // A link we signed ourselves for the other shop's question still finds nothing here.
    const forged = await signLink(env.LINK_SECRET, { companyId: mine.companyId, memberId: "olive", uploadId: "up-1", conversationId: "c", expiresAt: Date.now() + 60_000, questionId: theirs.second.id });
    expect((await send(mine.companyId, "olive", `https://closebook.test/receipt/${forged}`, photo(8))).status).toBe(409);
    expect((await visit(mine.companyId, "olive", `/bills/photo?q=${encodeURIComponent(theirs.first.id)}`)).status).toBe(404);
    expect((await (await connect(mine.companyId, "rae")).call("send_bill", { questionId: mine.first.id })).text).toContain("NOT_PERMITTED");
    for (const path of [`/bills?month=${NOV}`, `/bills/photo?q=${encodeURIComponent(mine.first.id)}`]) expect((await visit(mine.companyId, "vic", path)).status).toBe(403);
    expect((await exports.default.fetch(`https://closebook.test/bills?month=${NOV}`, { redirect: "manual" })).status).toBe(303);
  });
});
