// Why: runs fifty made-up jobs through the real worker and counts what a model would read and write.
// The model is scripted, so these are sizes, not a bill. Run: npm run cost
import { env, exports } from "cloudflare:workers";
import { expect, it } from "vitest";
import { conversationName } from "../src/conversations.ts";
import { cookieFor } from "./people.ts";
import { signLink } from "../src/links.ts";
import { plan, resetPlan, type Step } from "./script.ts";
import { demoShop, line, rows, seed, type Shop, usd } from "./seed.ts";

const post: Step = { tool: "post_entries", input: (last: string) => ({ proposalId: /prop-[0-9a-f-]{36}/.exec(last)?.[0] }) };
const record = (more: object = {}): Step => ({
  tool: "record_expense",
  input: (_: string, message: string) => ({ receiptId: /[0-9a-f]{64}/.exec(message)?.[0], supplier: "Corner Shop", date: "2026-11-25", amount: "60.00", currency: "USD", tax: null, what: "cleaning cloths", paidFrom: "bank", ...more }),
});

/** 200 bank lines of 10.00 out. 195 are booked and 5 are left open. */
function month(): Shop {
  const lines = Array.from({ length: 200 }, (_, i) => line(`b${1000 + i}`, "2026-11-12", "out", "10.00", `CARD PAYMENT ${1000 + i} CORNER SHOP`));
  return demoShop("native-neon", { lines, documents: [], statement: { period: "2026-11", opening: "5000.00", closing: "3000.00", currency: "USD" } });
}

type Kind = { name: string; jobs: number; shop?: () => Shop; receipt: boolean; steps(shop: Shop): Step[]; then?: Step[]; approve?: boolean };
const kinds: Kind[] = [
  { name: "expense, small", jobs: 25, receipt: true, steps: () => [record(), { text: "Recorded: 60.00 USD for cleaning cloths." }] },
  { name: "expense, unreadable", jobs: 5, receipt: true, steps: () => [record({ amount: null }), { text: "I can't read the total. What was it?" }] },
  { name: "expense, approved", jobs: 10, receipt: true, approve: true, steps: () => [record({ amount: "250.00" }), { text: "It is with your accountant." }], then: [post, { text: "Approved and recorded." }] },
  { name: "looking and matching", jobs: 5, receipt: false, shop: month, steps: () => [{ tool: "match_lines", input: { period: "2026-11" } }, { text: "These lines need you." }] },
  {
    name: "month of 200 lines", jobs: 5, receipt: false, shop: month, approve: true,
    steps: (shop) => [
      { tool: "list_transactions", input: { period: "2026-11" } },
      { tool: "match_lines", input: { period: "2026-11" } },
      {
        tool: "request_approval",
        input: {
          period: "2026-11",
          entries: shop.lines.slice(0, 195).map((l) => ({ date: l.date, debit: "supplies", credit: "bank", money: usd("10.00"), description: "Corner Shop: supplies", bankId: l.bankId })),
          openLines: shop.lines.slice(195).map((l) => ({ bankId: l.bankId, why: "No receipt, and the owner hasn't answered" })),
        },
      },
      post,
      { text: "November is closed. Five lines are open." },
    ],
  },
];

it.each(kinds)("$name", async (kind) => {
  const total = { calls: 0, read: 0, written: 0, ms: 0 };
  for (let job = 0; job < kind.jobs; job += 1) {
    const shop = await seed(kind.shop?.() ?? demoShop());
    const worker = env.CLOSEBOOK_WORKER.getByName(conversationName(shop.companyId, "chat"));
    const add = () => { total.calls += plan.modelCalls; total.read += plan.promptChars; total.written += plan.answerChars; };
    resetPlan(kind.steps(shop));
    const start = Date.now();
    await worker.receive("olive", { id: "m1", text: "Please do this for me", ...(kind.receipt && { receipt: { mimeType: "image/png", bytes: new Uint8Array([137, 80, 78, 71, ...crypto.getRandomValues(new Uint8Array(32))]) } }) });
    if (kind.then) { await worker.result("m1"); add(); resetPlan(kind.then); }
    if (kind.approve) {
      const waiting = () => rows<{ proposal_id: string; payload_hash: string; expires_at: Date }>(shop.companyId, "SELECT * FROM proposals WHERE status = 'PENDING'");
      let [p] = await waiting();
      while (!p) { await new Promise((r) => setTimeout(r, 20)); [p] = await waiting(); }
      const token = await signLink(env.LINK_SECRET, { companyId: shop.companyId, proposalId: p.proposal_id, memberId: "rae", expiresAt: p.expires_at.getTime() });
      const done = await exports.default.fetch(`https://closebook.test/approve/${token}`, { method: "POST", redirect: "manual", headers: { cookie: await cookieFor(shop.companyId, "rae") }, body: new URLSearchParams({ decision: "approve", payloadHash: p.payload_hash }) });
      expect(done.status).toBe(200);
      const posted = async () => (await rows<{ status: string }>(shop.companyId, "SELECT status FROM proposals"))[0]?.status;
      while ((await posted()) !== "COMMITTED") await new Promise((r) => setTimeout(r, 20));
      await worker.result(kind.then ? `decided-${p.proposal_id}` : "m1");
    } else await worker.result("m1");
    add();
    total.ms += Date.now() - start;
  }
  const per = (n: number) => Math.round(n / kind.jobs);
  console.log(`COST ${JSON.stringify({ kind: kind.name, jobs: kind.jobs, modelCalls: per(total.calls), charsRead: per(total.read), charsWritten: per(total.written), images: kind.receipt ? per(total.calls) : 0, ms: per(total.ms) })}`);
}, 60_000);
