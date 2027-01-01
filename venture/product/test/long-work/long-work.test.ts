// Why: long work from an AI app: the handle, the events, the confirmation, and a person who leaves in the middle.
import { env } from "cloudflare:workers";
import { CreateTaskResultV2Schema, GetTaskResultV2Schema } from "@modelcontextprotocol/ext-tasks/core/v2";
import { describe, expect, it } from "vitest";
import { database } from "../../src/db.ts";
import { sealConfirmation } from "../../src/links.ts";
import { authorize } from "../mcp/connect.ts";
import { eventually } from "../people.ts";
import { resetPlan } from "../script.ts";
import { demoShop, rows, seed } from "../seed.ts";
import { callTool, FORMS, rpc, TASKS } from "./rpc.ts";

const NOV = "2026-11";
const POLL = "events/poll";
const change = (companyId: string, sql: string) => database(env.OWNER_URL).tx(companyId, (q) => q(sql));
const token = async (companyId: string, memberId: string) => (await authorize(companyId, memberId)).access;
const statusOf = async (companyId: string) => (await rows<{ status: string }>(companyId, "SELECT status FROM matters"))[0]?.status;
const reaches = (companyId: string, s: string) => eventually(() => statusOf(companyId), (v) => v === s);

async function shopWith(...people: [string, string][]) {
  resetPlan([]);
  const { companyId } = await seed(demoShop());
  for (const [id, role] of people) await change(companyId, `INSERT INTO members VALUES ('${companyId}', '${id}', '${role}')`);
  return companyId;
}
/** Started by Olive from an app that knows Tasks. Two questions wait for her. */
async function started(...people: [string, string][]) {
  const companyId = await shopWith(...people);
  const owner = await token(companyId, "olive");
  const { result: task } = await callTool(owner, "start_close", { period: NOV }, TASKS);
  expect(await reaches(companyId, "waiting_owner")).toBe("waiting_owner");
  return { companyId, owner, task, jobId: task.taskId as string };
}
async function answerAll(access: string) {
  const { result } = await callTool(access, "list_open_questions", {});
  for (const q of result.structuredContent.questions) await callTool(access, "answer_question", { questionId: q.id, answer: "cleaning cloths" });
}
/** The month waits for Rae to sign it. */
async function toSign(...people: [string, string][]) {
  const s = await started(...people);
  await answerAll(s.owner);
  expect(await reaches(s.companyId, "waiting_review")).toBe("waiting_review");
  const rae = await token(s.companyId, "rae");
  const { result } = await callTool(rae, "review_close", { period: NOV });
  return { ...s, rae, args: { period: NOV, proposalId: result.structuredContent.approval.proposalId as string } };
}
const proposal = async (companyId: string) => (await rows<{ status: string; payload_hash: string }>(companyId, "SELECT status, payload_hash FROM proposals"))[0]!;
const yes = (requestState: string, decision = "approve") => ({ requestState, inputResponses: { approve: { action: "accept", content: { decision } } } });

describe("a close as a task", () => {
  it("gives a handle at once, which nobody can guess, and runs for this shop and person", async () => {
    const { companyId, task, jobId } = await started();
    expect(CreateTaskResultV2Schema.safeParse(task).error).toBeUndefined();
    expect(task).toMatchObject({ resultType: "task", status: "working", ttlMs: null });
    expect(jobId).toMatch(/_[A-Za-z0-9_-]{22}$/);
    expect((await started()).jobId.slice(-22)).not.toBe(jobId.slice(-22));
    expect(await rows(companyId, "SELECT job_id, member_id FROM jobs")).toEqual([{ job_id: jobId, member_id: "olive" }]);
    // Runs still, days after the answer went out. The local runtime says "running" while it waits.
    expect(["running", "waiting"]).toContain((await (await env.MONTHLY_CLOSE.get(jobId)).status()).status);
  });

  it("starting twice gives the same handle", async () => {
    const { owner, jobId } = await started();
    expect((await callTool(owner, "start_close", { period: NOV }, TASKS)).result.taskId).toBe(jobId);
  });

  it("an app without Tasks gets a normal answer with the job ID, and no task methods", async () => {
    const companyId = await shopWith();
    const owner = await token(companyId, "olive");
    const { result } = await callTool(owner, "start_close", { period: NOV });
    expect(result.resultType).toBe("complete");
    expect(result.content[0].text).toContain("get_job_status");
    const { jobId } = result.structuredContent;
    expect((await callTool(owner, "get_job_status", { jobId })).result.structuredContent).toMatchObject({ jobId, period: NOV, ended: false });
    expect((await rpc(owner, "tasks/get", { taskId: jobId })).error?.code).toBe(-32021);
  });

  it("the task and the tool tell the same story, to the end", async () => {
    const { companyId, owner, jobId, rae, args } = await toSign();
    const both = async () => {
      const task = (await rpc(owner, "tasks/get", { taskId: jobId }, TASKS)).result;
      expect(GetTaskResultV2Schema.safeParse(task).error).toBeUndefined();
      return { task, tool: (await callTool(owner, "get_job_status", { jobId })).result };
    };
    const now = await both();
    expect(now.task).toMatchObject({ status: "working", statusMessage: now.tool.structuredContent.message });
    expect(now.tool.structuredContent).toMatchObject({ status: "waiting_review", ended: false });
    const asked = await callTool(rae, "approve_close", args, FORMS);
    await callTool(rae, "approve_close", args, FORMS, yes(asked.result.requestState));
    expect(await reaches(companyId, "closed")).toBe("closed");
    const end = await both();
    expect(end.task).toMatchObject({ status: "completed", result: { structuredContent: { status: "closed", period: NOV } } });
    expect(end.tool.structuredContent).toMatchObject({ status: "closed", ended: true });
  });

  it("another shop's handle is the same as one that never was", async () => {
    const { jobId } = await started();
    const other = await token(await shopWith(), "olive");
    for (const method of ["tasks/get", "tasks/update", "tasks/cancel"]) {
      const [theirs, none] = [await rpc(other, method, { taskId: jobId }, TASKS), await rpc(other, method, { taskId: "none" }, TASKS)];
      expect(theirs.error).toMatchObject({ code: -32602 });
      expect(theirs.error).toEqual(none.error);
    }
    const [a, b] = [await callTool(other, "get_job_status", { jobId }), await callTool(other, "get_job_status", { jobId: "none" })];
    expect(a.result).toMatchObject({ isError: true });
    expect(a.result.content).toEqual(b.result.content);
  });

  it("a viewer can't read a job, and a cancelled task doesn't stop the shop's close", async () => {
    const { companyId, owner, jobId } = await started();
    const vic = await token(companyId, "vic");
    expect((await rpc(vic, "tasks/get", { taskId: jobId }, TASKS)).error).toBeDefined();
    expect((await callTool(vic, "get_job_status", { jobId })).result.isError).toBe(true);
    expect((await rpc(owner, "tasks/cancel", { taskId: jobId }, TASKS)).result).toBeDefined();
    expect((await rpc(owner, "tasks/get", { taskId: jobId }, TASKS)).result.status).toBe("working");
  });
});

describe("events", () => {
  const now = async (access: string, name: string) => (await rpc(access, POLL, { name, arguments: {}, cursor: null })).result.cursor as string;
  const poll = (access: string, name: string, cursor: string | null, more: object = {}) => rpc(access, POLL, { name, arguments: {}, cursor, ...more });

  it("are offered by role, and start from now", async () => {
    const { owner, companyId } = await started();
    const names = async (access: string) => (await rpc(access, "events/list")).result.events.map((e: { name: string }) => e.name);
    expect(await names(owner)).toEqual(["close.waiting_for_you", "close.ended"]);
    expect(await names(await token(companyId, "rae"))).toEqual(["close.ready_to_approve"]);
    expect((await poll(owner, "close.waiting_for_you", null)).result).toMatchObject({ events: [], hasMore: false, truncated: false });
    expect((await poll(owner, "close.ready_to_approve", null)).error?.code).toBe(-32024);
    expect((await poll(owner, "close.nothing", null)).error?.code).toBe(-32023);
    expect((await poll(owner, "close.ended", "not-ours")).error?.code).toBe(-32602);
    expect((await rpc(owner, POLL, { name: "close.ended", arguments: { companyId } })).error?.code).toBe(-32602);
    expect((await rpc(owner, POLL, { name: "close.ended" }, {}, { "mcp-name": "close.waiting_for_you" })).error?.code).toBe(-32020);
  });

  it("reach only the right person of the same shop, once, with nothing from the records", async () => {
    const companyId = await shopWith(["rob", "reviewer"]);
    const other = await token(await shopWith(), "olive");
    const [owner, rae, rob] = [await token(companyId, "olive"), await token(companyId, "rae"), await token(companyId, "rob")];
    const [mine, theirs, raes, robs] = [await now(owner, "close.waiting_for_you"), await now(other, "close.waiting_for_you"), await now(rae, "close.ready_to_approve"), await now(rob, "close.ready_to_approve")];
    await callTool(owner, "start_close", { period: NOV });
    const got = await eventually(() => poll(owner, "close.waiting_for_you", mine), (r) => r.result.events.length > 0);
    expect(got.result.events).toHaveLength(1);
    const [event] = got.result.events;
    expect(event).toMatchObject({ name: "close.waiting_for_you", eventId: expect.any(String), timestamp: expect.any(String), data: { period: NOV, jobId: expect.any(String), summary: expect.stringContaining("2 questions") } });
    expect(Object.keys(event.data).sort()).toEqual(["jobId", "period", "summary"]);
    await answerAll(owner);
    const asked = await eventually(() => poll(rae, "close.ready_to_approve", raes), (r) => r.result.events.length > 0);
    expect(asked.result.events).toHaveLength(1);
    for (const words of ["80.00", "CITY", "CARD", "cleaning", "olive"]) expect(JSON.stringify([event, asked.result])).not.toContain(words);
    expect((await poll(owner, "close.waiting_for_you", got.result.cursor)).result.events).toEqual([]);
    expect((await poll(other, "close.waiting_for_you", theirs)).result.events).toEqual([]);
    expect((await poll(rob, "close.ready_to_approve", robs)).result.events).toEqual([]); // another accountant was asked
  });

  it("come in parts when there are many, and say when some were skipped", async () => {
    const companyId = await shopWith();
    const owner = await token(companyId, "olive");
    const from = await now(owner, "close.ended");
    await change(companyId, `INSERT INTO member_events SELECT '${companyId}', 'olive', n, 'e' || n, 'close.ended', '${NOV}', 'job', 'It ended.', now() - (4 - n) * interval '1 hour' FROM generate_series(1, 3) n`);
    const first = (await poll(owner, "close.ended", from, { maxEvents: 2 })).result;
    expect([first.events.map((e: { eventId: string }) => e.eventId), first.hasMore]).toEqual([["e1", "e2"], true]);
    const rest = (await poll(owner, "close.ended", first.cursor)).result;
    expect([rest.events.map((e: { eventId: string }) => e.eventId), rest.hasMore]).toEqual([["e3"], false]);
    const late = (await poll(owner, "close.ended", from, { maxAgeMs: 90 * 60_000 })).result;
    expect([late.events.map((e: { eventId: string }) => e.eventId), late.truncated]).toEqual([["e3"], true]);
  });

  it("stop for a person whose role changed", async () => {
    const { companyId, rae } = await toSign();
    const cursor = await now(rae, "close.ready_to_approve");
    await change(companyId, "UPDATE members SET role = 'viewer' WHERE member_id = 'rae'");
    expect((await poll(rae, "close.ready_to_approve", cursor)).error?.code).toBe(-32024);
  });
});

describe("signing a month asks first", () => {
  it("names the shop and the effect, and does nothing until the person says yes", async () => {
    const { companyId, rae, args } = await toSign();
    const asked = await callTool(rae, "approve_close", args, FORMS);
    expect(asked.result.resultType).toBe("input_required");
    const { message } = asked.result.inputRequests.approve.params;
    for (const words of [NOV, "Made-up shop", "locks"]) expect(message).toContain(words);
    for (const no of [{ action: "decline" }, { action: "cancel" }, { action: "accept", content: { decision: "not_now" } }, { action: "accept", content: {} }]) {
      const { result } = await callTool(rae, "approve_close", args, FORMS, { requestState: asked.result.requestState, inputResponses: { approve: no } });
      expect(JSON.stringify(result)).not.toContain("Signed");
      expect((await proposal(companyId)).status).toBe("PENDING");
    }
    const signed = await callTool(rae, "approve_close", args, FORMS, yes(asked.result.requestState));
    expect(signed.result.content[0].text).toContain("Signed");
    expect((await callTool(rae, "approve_close", args, FORMS, yes(asked.result.requestState))).result.isError).toBe(true); // the same answer again
    expect(await reaches(companyId, "closed")).toBe("closed");
    expect(await rows(companyId, "SELECT via FROM audit WHERE kind = 'transition' AND outcome = 'APPROVED'")).toEqual([{ via: "confirmed" }]);
  });

  it("refuses a seal from another person, another shop, other arguments, or too late", async () => {
    const mine = await toSign(["rob", "reviewer"]);
    const { requestState } = (await callTool(mine.rae, "approve_close", mine.args, FORMS)).result;
    const their = await toSign(); // where Rae is the accountant too
    const p = await proposal(their.companyId);
    const seal = (over: object) => sealConfirmation(env.LINK_SECRET, { companyId: their.companyId, memberId: "rae", tool: "approve_close", args: their.args, payloadHash: p.payload_hash, confirmUntil: Date.now() + 60_000, ...over });
    const bad: [string, string, object][] = [
      ["another shop", their.rae, yes(requestState)],
      ["another person", their.rae, yes(await seal({ memberId: "rob" }))],
      ["another tool", their.rae, yes(await seal({ tool: "record_expense" }))],
      ["other arguments", their.rae, yes(await seal({ args: { ...their.args, period: "2026-10" } }))],
      ["other entries", their.rae, yes(await seal({ payloadHash: "0".repeat(64) }))],
      ["too late", their.rae, yes(await seal({ confirmUntil: Date.now() - 1 }))],
      ["changed", their.rae, yes(`${(await seal({})).slice(0, -2)}xx`)],
      ["no seal", their.rae, { inputResponses: yes("").inputResponses }],
    ];
    for (const [why, access, more] of bad) {
      const out = await callTool(access, "approve_close", their.args, FORMS, more);
      expect([why, out.result?.isError === true || out.result?.resultType === "input_required"]).toEqual([why, true]);
      expect([why, (await proposal(their.companyId)).status]).toEqual([why, "PENDING"]);
    }
    const rob = await token(mine.companyId, "rob");
    expect((await callTool(rob, "approve_close", mine.args, FORMS, yes(requestState))).result.isError).toBe(true);
    expect((await proposal(mine.companyId)).status).toBe("PENDING");
    expect((await callTool(their.rae, "approve_close", their.args, FORMS, yes(await seal({})))).result.content[0].text).toContain("Signed"); // a good one works
  });

  it("an app that can't ask: the person gets a code, and the app never sees it", async () => {
    const { companyId, rae, args } = await toSign();
    const first = (await callTool(rae, "approve_close", args)).result;
    const { confirmation } = first.structuredContent;
    const sent = () => rows<{ to_member: string; body: string }>(companyId, "SELECT to_member, body FROM outbox WHERE kind = 'code'");
    const [mail] = await sent();
    const code = /\b[0-9A-Z]{4}-[0-9A-Z]{4}\b/.exec(mail!.body)![0];
    expect(mail!.to_member).toBe("rae");
    expect(JSON.stringify(first)).not.toContain(code);
    await callTool(rae, "approve_close", args);
    expect(await sent()).toHaveLength(1); // asking again doesn't fill their inbox
    for (const wrong of [{ code: "AAAA-AAAA", confirmation }, { code }, { code, confirmation: `${confirmation}x` }]) {
      const { result } = await callTool(rae, "approve_close", { ...args, ...wrong });
      expect(result.isError).toBe(true);
      expect((await proposal(companyId)).status).toBe("PENDING");
    }
    const done = await callTool(rae, "approve_close", { ...args, confirmation, code: ` ${code.toLowerCase()} ` });
    expect(done.result.content[0].text).toContain("Signed");
    expect(await rows(companyId, "SELECT via FROM audit WHERE kind = 'transition' AND outcome = 'APPROVED'")).toEqual([{ via: "code" }]);
  });

  it("an owner can't sign, whatever they send", async () => {
    const { companyId, owner, args } = await toSign();
    expect((await callTool(owner, "approve_close", args, FORMS)).result.isError).toBe(true);
    expect((await proposal(companyId)).status).toBe("PENDING");
  });
});

describe("somebody leaves in the middle", () => {
  const why = async (companyId: string) => (await rows<{ why: string }>(companyId, "SELECT why FROM jobs ORDER BY run DESC LIMIT 1"))[0]!.why;
  const toOwners = (companyId: string) => rows<{ to_member: string }>(companyId, "SELECT to_member FROM outbox WHERE kind = 'close.needs_person' ORDER BY to_member");

  it("an accountant demoted while the month waits: it stops at once, unsigned, and says why", async () => {
    const { companyId, rae, args } = await toSign();
    const asked = await callTool(rae, "approve_close", args, FORMS);
    await change(companyId, "UPDATE members SET role = 'viewer' WHERE member_id = 'rae'");
    await env.EVENTS.send({ kind: "people_changed", companyId, memberId: "rae" });
    expect((await callTool(rae, "approve_close", args, FORMS, yes(asked.result.requestState))).result.isError).toBe(true);
    expect(await reaches(companyId, "needs_person")).toBe("needs_person");
    expect(await why(companyId)).toContain("accountant");
    expect((await proposal(companyId)).status).toBe("INVALIDATED");
    expect(await rows(companyId, "SELECT 1 FROM entries")).toEqual([]);
    expect(await toOwners(companyId)).toEqual([{ to_member: "olive" }]);
  });

  it("a wake that changes nothing uses up no reminder and ends no review", async () => {
    const { companyId, owner } = await started();
    const nudge = async () => { for (const memberId of ["olive", "rae"]) await env.EVENTS.send({ kind: "people_changed", companyId, memberId }); };
    await nudge();
    await nudge();
    await new Promise((r) => setTimeout(r, 1500));
    expect(await rows(companyId, "SELECT reminders FROM questions")).toEqual([{ reminders: 0 }, { reminders: 0 }]);
    await answerAll(owner);
    expect(await reaches(companyId, "waiting_review")).toBe("waiting_review");
    await nudge();
    await new Promise((r) => setTimeout(r, 1500));
    expect(await statusOf(companyId)).toBe("waiting_review");
    expect((await proposal(companyId)).status).toBe("PENDING");
  });

  it("an owner removed on our page: it stops, and another owner goes on with the same questions", async () => {
    const { companyId } = await started(["omar", "owner"]);
    await change(companyId, "UPDATE members SET active = false WHERE member_id = 'olive'");
    await env.EVENTS.send({ kind: "people_changed", companyId, memberId: "olive" });
    expect(await reaches(companyId, "needs_person")).toBe("needs_person");
    expect(await why(companyId)).toContain("started");
    expect(await rows(companyId, "SELECT 1 FROM proposals")).toEqual([]);
    expect(await toOwners(companyId)).toEqual([{ to_member: "omar" }]);
    const omar = await token(companyId, "omar");
    await callTool(omar, "start_close", { period: NOV });
    expect(await reaches(companyId, "waiting_owner")).toBe("waiting_owner");
    await answerAll(omar);
    expect(await reaches(companyId, "waiting_review")).toBe("waiting_review");
  });

  it("nobody woke it: it still looks before the month goes to the accountant", async () => {
    const { companyId, owner } = await started(["omar", "owner"]);
    const omar = await token(companyId, "omar");
    await change(companyId, "UPDATE members SET role = 'viewer' WHERE member_id = 'olive'");
    await answerAll(omar);
    expect(await reaches(companyId, "needs_person")).toBe("needs_person");
    expect(await rows(companyId, "SELECT 1 FROM proposals")).toEqual([]);
    expect((await callTool(owner, "start_close", { period: NOV })).result.isError).toBe(true);
  });
});
