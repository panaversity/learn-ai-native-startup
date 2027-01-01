// Why: what each job used is written down once, under one ID that follows it everywhere, and only for its own shop.
import { calculateCost, createModels } from "@earendil-works/pi-ai/models";
import { anthropicProvider } from "@earendil-works/pi-ai/providers/anthropic";
import { fauxAssistantMessage } from "@earendil-works/pi-ai/providers/faux";
import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { conversationName } from "../../src/conversations.ts";
import { answerQuestion, startClose } from "../../src/closing/start.ts";
import { signLink } from "../../src/links.ts";
import { recordModelCall, recordUsage } from "../../src/meter.ts";
import { connect } from "../mcp/connect.ts";
import { cookieFor, eventually } from "../people.ts";
import { plan, resetPlan, type Step } from "../script.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const NOV = "2026-11";
type Row = { part: string; work: string; job: string; correlation_id: string; model: string | null; input_tokens: number; cache_read_tokens: number; cache_write_tokens: number; output_tokens: number; cost_usd: string | null; review_minutes: number | null; outcome: string | null };
const usage = (companyId: string, where = "true") => rows<Row>(companyId, `SELECT * FROM usage WHERE ${where} ORDER BY at, usage_key`);
const photo = () => ({ mimeType: "image/png", bytes: new Uint8Array([137, 80, 78, 71, ...crypto.getRandomValues(new Uint8Array(16))]) });
const expense = (amount: string): Step => ({ tool: "record_expense", input: (_: string, message: string) => ({ receiptId: /[0-9a-f]{64}/.exec(message)?.[0], supplier: "Corner Shop", date: "2026-11-25", amount, currency: "USD", tax: null, what: "cleaning cloths", paidFrom: "bank" }) });
const post: Step = { tool: "post_entries", input: (last: string) => ({ proposalId: /prop-[0-9a-f-]{36}/.exec(last)?.[0] }) };

async function open() {
  const shop = await seed(demoShop());
  const { companyId } = shop;
  const olive = { companyId, memberId: "olive", via: "agent" as const };
  const worker = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, "chat"));
  const decide = async (decision: "approve" | "reject", minutes = "") => {
    const [p] = await eventually(() => rows<{ proposal_id: string; payload_hash: string; expires_at: Date }>(companyId, "SELECT * FROM proposals WHERE status = 'PENDING'"), (r) => r.length === 1);
    const token = await signLink(env.LINK_SECRET, { companyId, proposalId: p!.proposal_id, memberId: "rae", expiresAt: p!.expires_at.getTime() });
    const done = await exports.default.fetch(`https://closebook.test/approve/${token}`, { method: "POST", redirect: "manual", headers: { cookie: await cookieFor(companyId, "rae") }, body: new URLSearchParams({ decision, minutes, payloadHash: p!.payload_hash }) });
    expect(done.status).toBe(200);
    return p!.proposal_id;
  };
  const answerAll = async () => {
    const waiting = await eventually(() => rows<{ question_id: string }>(companyId, "SELECT question_id FROM questions WHERE status = 'waiting'"), (r) => r.length === 2);
    for (const q of waiting) await answerQuestion(env, olive, q.question_id, "cleaning supplies");
  };
  const ended = () => eventually(() => usage(companyId, "part = 'process'"), (r) => r.length > 0);
  return { companyId, olive, worker, decide, answerAll, ended };
}

const lines: string[] = [];
const listen = () => {
  lines.length = 0;
  for (const to of ["log", "error"] as const) vi.spyOn(console, to).mockImplementation((line) => void lines.push(String(line)));
};
const logged = () => lines.flatMap((l) => { try { return [JSON.parse(l) as Record<string, unknown>]; } catch { return []; } });
afterEach(() => vi.restoreAllMocks());

describe("what a message used", () => {
  it("one row for each model call, all with the message's ID, its tokens and its cost", async () => {
    const { companyId, worker } = await open();
    resetPlan([expense("60.00"), { text: "Recorded." }]);
    await worker.receive("olive", { id: "m1", text: "cloths", receipt: photo() });
    await worker.result("m1");
    const all = await usage(companyId);
    expect(plan.modelCalls).toBe(2);
    expect(all).toHaveLength(2);
    const [{ correlation_id: id }] = (await rows<{ correlation_id: string }>(companyId, "SELECT correlation_id FROM assignments")) as [{ correlation_id: string }];
    for (const r of all) {
      expect(r).toMatchObject({ part: "model", work: "message", job: "chat:m1", correlation_id: id, model: "faux/scripted", outcome: null });
      expect(r.input_tokens + r.cache_read_tokens + r.cache_write_tokens).toBeGreaterThan(0);
      expect(r.output_tokens).toBeGreaterThan(0);
      expect(r.cost_usd).toBeNull(); // the scripted model has no price, and "unknown" isn't "free"
    }
  });

  it("the cost is what the price list says for the real model", async () => {
    const { companyId } = await open();
    const models = createModels();
    models.setProvider(anthropicProvider());
    const model = models.getModel("anthropic", env.PI_MODEL)!;
    const used = { input: 10_000, output: 2_000, cacheRead: 50_000, cacheWrite: 4_000, totalTokens: 66_000, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
    calculateCost(model, used);
    await recordModelCall(env, companyId, { correlationId: "c", job: "j" }, { ...fauxAssistantMessage("x"), provider: "anthropic", model: model.id, usage: used });
    // By hand: 10,000 at $2, 50,000 at $0.10, 4,000 at $2.50 and 2,000 at $10, each for a million.
    expect(await usage(companyId)).toMatchObject([{ model: "anthropic/claude-sonnet-5-5", input_tokens: 10_000, cache_read_tokens: 50_000, cache_write_tokens: 4_000, output_tokens: 2_000, cost_usd: "0.055000" }]);
  });

  it("the same message delivered twice is one job, and used nothing twice", async () => {
    const { companyId, worker } = await open();
    resetPlan([{ text: "Hello." }]);
    await worker.receive("olive", { id: "m1", text: "hi" });
    await worker.receive("olive", { id: "m1", text: "hi" });
    await worker.result("m1");
    expect(await usage(companyId)).toHaveLength(1);
  });

  it("two messages in one conversation are two jobs, also when the second came while the first ran", async () => {
    const { companyId, worker } = await open();
    resetPlan([{ text: "Yes." }]);
    await Promise.all([worker.receive("olive", { id: "m1", text: "one" }), worker.receive("olive", { id: "m2", text: "two" })]);
    await Promise.all([worker.result("m1"), worker.result("m2")]);
    const all = await usage(companyId);
    expect(all.map((r) => r.job).sort()).toEqual(["chat:m1", "chat:m2"]);
    expect(new Set(all.map((r) => r.correlation_id)).size).toBe(2);
  });

  it("a crash in the middle leaves exactly one row for each call the model answered", async () => {
    const { companyId, worker } = await open();
    resetPlan([expense("60.00"), { text: "Recorded." }], { killAfterPosting: true });
    await worker.receive("olive", { id: "m1", text: "cloths", receipt: photo() }).catch(() => {});
    const again = async (): Promise<unknown> => env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, "chat")).result("m1").catch(() => null);
    await eventually(again, (r) => r !== null);
    expect(plan.kills).toBe(1);
    expect(await usage(companyId)).toHaveLength(plan.modelCalls);
  });

  it("an expense the accountant decides on keeps its ID, and says accepted and how long it took", async () => {
    const { companyId, worker, decide } = await open();
    resetPlan([expense("250.00"), { text: "It is with your accountant." }]);
    await worker.receive("olive", { id: "m1", text: "cloths", receipt: photo() });
    await worker.result("m1");
    resetPlan([post, { text: "Recorded." }]);
    const proposalId = await decide("approve", "4");
    await worker.result(`decided-${proposalId}`);
    const all = await usage(companyId);
    expect(all.map((r) => r.part).sort()).toEqual(["model", "model", "model", "model", "review"]);
    expect(new Set(all.map((r) => r.correlation_id)).size).toBe(1);
    expect(all.find((r) => r.part === "review")).toMatchObject({ work: "record_expense", outcome: "accepted", review_minutes: 4, model: null });
  });
});

describe("what a close used", () => {
  it("one row from the process and one from the review, with the job's ID, and no model", async () => {
    const { companyId, olive, decide, answerAll, ended } = await open();
    const { id } = await startClose(env, olive, NOV);
    await answerAll();
    await decide("approve", "35");
    await ended();
    const all = await usage(companyId);
    expect(all).toHaveLength(2);
    const [job] = await rows<{ correlation_id: string }>(companyId, "SELECT correlation_id FROM jobs");
    for (const r of all) expect(r).toMatchObject({ job: id, correlation_id: job!.correlation_id, model: null });
    expect(all.find((r) => r.part === "process")).toMatchObject({ work: "close", cost_usd: "0.000000" });
    expect(all.find((r) => r.part === "review")).toMatchObject({ work: "close_month", outcome: "accepted", review_minutes: 35 });
  });

  it("sent back is corrected, and the next run is another job", async () => {
    const { companyId, olive, decide, answerAll, ended } = await open();
    await startClose(env, olive, NOV);
    await answerAll();
    await decide("reject");
    await ended();
    expect(await usage(companyId, "part = 'review'")).toMatchObject([{ outcome: "corrected", review_minutes: null }]);
    await startClose(env, olive, NOV);
    await decide("approve");
    const reviews = await eventually(() => usage(companyId, "part = 'review'"), (r) => r.length === 2);
    expect(reviews.map((r) => r.outcome)).toEqual(["corrected", "accepted"]);
    expect(new Set(reviews.map((r) => r.correlation_id)).size).toBe(2);
  });

  it("one message that starts two months starts two jobs, each with its own ID", async () => {
    const { companyId, olive } = await open();
    const [a, b] = [await startClose(env, olive, NOV, { correlationId: "one-message" }), await startClose(env, olive, "2026-10", { correlationId: "one-message" })];
    expect([a.started, b.started]).toEqual([true, true]);
    expect(a.correlationId).toBe("one-message");
    expect(new Set((await rows<{ correlation_id: string }>(companyId, "SELECT correlation_id FROM jobs")).map((j) => j.correlation_id)).size).toBe(2);
  });

  it("minutes that make no sense are left out, and never stop a decision", async () => {
    const { companyId, olive, decide, answerAll } = await open();
    await startClose(env, olive, NOV);
    await answerAll();
    await decide("approve", "-3000");
    expect(await usage(companyId, "part = 'review'")).toMatchObject([{ outcome: "accepted", review_minutes: null }]);
  });
});

describe("one ID through every part", () => {
  it("from a message, through the process, to the accountant's decision and the logs", async () => {
    const { companyId, worker, decide, answerAll, ended } = await open();
    listen();
    resetPlan([{ tool: "start_close", input: { period: NOV } }, { text: "Started." }]);
    await worker.receive("olive", { id: "m1", text: "close November" });
    await worker.result("m1");
    await answerAll();
    await decide("approve");
    await ended();
    const all = await usage(companyId);
    expect(all.map((r) => r.part).sort()).toEqual(["model", "model", "process", "review"]);
    const ids = new Set(all.map((r) => r.correlation_id));
    expect(ids.size).toBe(1);
    const mine = logged().filter((l) => l.correlationId === [...ids][0]);
    // The queue's own lines come when it delivers: test/ready/.
    expect(new Set(mine.map((l) => l.event).filter((e) => e !== "work"))).toEqual(new Set(["model.call", "close.status", "decision", "close.step", "door"]));
    expect(mine.every((l) => l.companyId === companyId)).toBe(true);
  });

  it("from an AI app, through the process, and back to the app that signs", async () => {
    const { companyId } = await open();
    listen();
    const owner = await connect(companyId, "olive");
    await owner.call("start_close", { period: NOV });
    const { data } = await eventually(() => owner.call("list_open_questions"), (r) => r.data.questions.length === 2);
    for (const q of data.questions as { id: string }[]) await owner.call("answer_question", { questionId: q.id, answer: "cleaning cloths" });
    await eventually(() => rows(companyId, "SELECT 1 FROM proposals WHERE status = 'PENDING'"), (r) => r.length === 1);
    const accountant = await connect(companyId, "rae");
    const month = await accountant.call("review_close", { period: NOV });
    await accountant.call("approve_close", { period: NOV, proposalId: month.data.approval.proposalId });
    const [job] = await rows<{ correlation_id: string }>(companyId, "SELECT correlation_id FROM jobs");
    const calls = await usage(companyId, "part = 'call'");
    expect(calls.map((r) => r.work)).toEqual(["start_close", "answer_question", "answer_question", "approve_close"]);
    for (const c of calls) expect(c).toMatchObject({ correlation_id: job!.correlation_id, model: null, cost_usd: "0.000000" });
    const tools = logged().filter((l) => l.event === "mcp.tool" && l.correlationId === job!.correlation_id).map((l) => l.name);
    expect(tools).toEqual(expect.arrayContaining(["start_close", "answer_question", "approve_close"]));
    expect(tools).not.toContain("list_open_questions"); // a look is no part of the job, and no job of its own
  });

  it("a log line never holds what was said", async () => {
    const { worker } = await open();
    listen();
    resetPlan([{ text: "SECRET-ANSWER" }]);
    await worker.receive("olive", { id: "m1", text: "SECRET-QUESTION" });
    await worker.result("m1");
    expect(lines.some((l) => l.includes("model.call"))).toBe(true);
    expect(lines.join()).not.toContain("SECRET");
  });
});

describe("whose rows they are", () => {
  const row = (key: string) => ({ key, correlationId: key, job: key, part: "call" as const, work: "start_close" });

  it("a shop reads only its own, and can't write another's", async () => {
    const [mine, theirs] = [await open(), await open()];
    await recordUsage(env, mine.companyId, row("mine"));
    await recordUsage(env, theirs.companyId, row("theirs"));
    expect((await usage(mine.companyId)).map((r) => r.job)).toEqual(["mine"]);
    expect(await rows(mine.companyId, `SELECT 1 FROM usage WHERE company_id = '${theirs.companyId}'`)).toEqual([]);
    await expect(appDb().tx(mine.companyId, (q) => q("INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work) VALUES ($1, 'x', 'x', 'x', 'call', 'x')", [theirs.companyId]))).rejects.toThrow(/row-level security/);
    expect(await rows("", "SELECT 1 FROM usage")).toEqual([]);
  });

  it("a row is written once, and never changed or removed", async () => {
    const { companyId } = await open();
    await recordUsage(env, companyId, row("one"));
    await recordUsage(env, companyId, row("one"));
    expect(await usage(companyId)).toHaveLength(1);
    await expect(rows(companyId, "UPDATE usage SET cost_usd = 0")).rejects.toThrow(/permission denied/);
    await expect(rows(companyId, "DELETE FROM usage")).rejects.toThrow(/permission denied/);
  });

  it("when the database is away, the row waits in the queue, and the work goes on", async () => {
    const { companyId } = await open();
    listen();
    const sent: unknown[] = [];
    const away = { ...env, DATABASE_URL: "postgresql://nobody@127.0.0.1:1/none", EVENTS: { send: async (w: unknown) => void sent.push(w) } } as unknown as Env;
    await recordUsage(away, companyId, row("late"));
    expect(sent).toEqual([{ kind: "usage", companyId, row: row("late") }]);
  });
});
