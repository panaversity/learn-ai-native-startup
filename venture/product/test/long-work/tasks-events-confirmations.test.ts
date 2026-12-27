// Step 23: long work in the chat. A task backed by the Workflow, events through a
// queue, and confirmations sealed to the person, the tool and the arguments.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { CaseFile } from "../../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../../src/casefile/store.js";
import { ConfirmationService, memoryConfirmationStore, openConfirmation } from "../../src/confirmations/confirmations.js";
import { fakeAdapter } from "../../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../../src/dsor/door.js";
import { EventBus, closeEventSchema, memoryEventQueue } from "../../src/events/events.js";
import { handleMcp, type JsonRpcRequest } from "../../src/mcp/server.js";
import { Tasks } from "../../src/tasks/tasks.js";
import { MonthlyClose, memoryWorkflowStore } from "../../src/workflow/monthly-close.js";
import { ApprovalService, memoryApprovalStore } from "../../src/worker/approvals.js";
import type { ToolDeps } from "../../src/tools/registry.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const reviewerA: Caller = { userId: "reviewer-a", companyId: "company-a", role: "reviewer" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };

async function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const memberships = stores.memberships([
    { userId: "owner-a", companyId: "company-a", role: "owner" },
    { userId: "reviewer-a", companyId: "company-a", role: "reviewer" },
    { userId: "owner-b", companyId: "company-b", role: "owner" },
  ]);
  let clock = new Date("2026-12-01T09:00:00Z");
  const now = () => clock;
  const advance = (ms: number) => {
    clock = new Date(clock.getTime() + ms);
  };
  const approvals = stores.approvals();
  const decisions = stores.decisions();
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships,
    rules: stores.rules({ approvalThresholdMinor: 100_000n }),
    approvals,
    idempotency: stores.idempotency(),
    decisions,
    intents: stores.intents(),
    evidence: stores.evidence(),
    now,
  });
  const delivered: string[] = [];
  const close = new MonthlyClose({
    store: memoryWorkflowStore(),
    now,
    authority: async (person) => {
      const role = await memberships.roleOf(person.userId, person.companyId);
      return role === "owner" || role === "reviewer";
    },
    steps: {
      reconcile: async () => "reconciled",
      postMatches: async () => "posted",
      collectExceptions: async () => "two questions",
      deliverReports: async () => {
        delivered.push("reports");
        return "delivered";
      },
    },
  });
  const queue = memoryEventQueue();
  const bus = new EventBus(queue);
  const heardByA: string[] = [];
  const heardByB: string[] = [];
  bus.subscribe({ companyId: "company-a", deliver: (event) => void heardByA.push(event.type) });
  bus.subscribe({ companyId: "company-b", deliver: (event) => void heardByB.push(event.type) });

  const tasks = new Tasks({ close, now, roleOf: (userId, companyId) => memberships.roleOf(userId, companyId), events: bus, newEventId: () => "event-1" });
  const confirmations = new ConfirmationService({
    secret: "test-confirmation-secret",
    store: memoryConfirmationStore(),
    now,
    memberships,
    ttlMs: 10 * 60 * 1000,
  });
  const tools: ToolDeps = {
    door,
    caseFile: new CaseFile(memoryCaseFileStore(), now),
    approvals: new ApprovalService({ secret: "s", store: memoryApprovalStore(), memberships, now }),
    now,
    tasks,
    confirmations,
  };
  const rpcDeps = (caller: Caller | null) => ({
    tokenForRequest: () => "token",
    callerForToken: async (): Promise<Caller> => {
      if (!caller) throw new Error("expired");
      return caller;
    },
    tools,
  });
  const call = (name: string, args: Record<string, unknown>): JsonRpcRequest => ({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  return { close, bus, queue, heardByA, heardByB, tasks, confirmations, memberships, approvals, decisions, delivered, advance, rpcDeps, call };
}

type Answer = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, unknown>; isError?: boolean };
const answerOf = (response: { result?: unknown } | null): Answer => response?.result as Answer;

describe("long work in the chat", () => {
  it("start_close returns a task handle at once and the Workflow runs with the tenant envelope", async () => {
    const { rpcDeps, call, close } = await setup();
    const answer = answerOf(await handleMcp(call("start_close", { period: "2026-11" }), rpcDeps(ownerA)));
    expect(answer.isError).toBe(false);
    expect(answer.structuredContent?.taskId).toBe("company:company-a:close:2026-11");
    expect(answer.structuredContent?.pollWith).toBe("get_job_status");
    const state = await close.inspect("company-a", "2026-11");
    expect(state?.companyId).toBe("company-a");
    expect(state?.startedBy).toBe("owner-a");
    expect(state?.status).toBe("waiting-owner");
  });

  it("tasks/get and get_job_status report the same status for the right company only", async () => {
    const { rpcDeps, call } = await setup();
    await handleMcp(call("start_close", { period: "2026-11" }), rpcDeps(ownerA));
    const byTask = await handleMcp({ jsonrpc: "2.0", id: 1, method: "tasks/get", params: { taskId: "company:company-a:close:2026-11" } }, rpcDeps(ownerA));
    const byTool = answerOf(await handleMcp(call("get_job_status", { period: "2026-11" }), rpcDeps(ownerA)));
    expect((byTask?.result as { status: string }).status).toBe(byTool.structuredContent?.status);

    // Company B gets nothing from A's handle, and its own period has no state.
    const bTask = await handleMcp({ jsonrpc: "2.0", id: 1, method: "tasks/get", params: { taskId: "company:company-a:close:2026-11" } }, rpcDeps(ownerB));
    expect(bTask?.error?.code).toBe(-32602);
    expect(bTask?.error?.message).not.toContain("company-a");
    const bStatus = answerOf(await handleMcp(call("get_job_status", { period: "2026-11" }), rpcDeps(ownerB)));
    expect(bStatus.structuredContent?.detail).toMatch(/No close has started/);
  });

  it("events reach only the same company's subscribers, through a queue, and carry no record contents", async () => {
    const { rpcDeps, call, heardByA, heardByB, bus, queue } = await setup();
    await handleMcp(call("start_close", { period: "2026-11" }), rpcDeps(ownerA));
    // Published, not delivered: the tool call never waits on a subscriber.
    expect(heardByA).toEqual([]);
    await bus.drain(queue);
    expect(heardByA).toEqual(["close.waiting_for_you"]);
    expect(heardByB).toEqual([]);
    expect(JSON.stringify(queue.rows)).not.toMatch(/question|flour|amount/i);
  });

  it("refuses an event that carries record contents (the strict schema)", async () => {
    expect(() =>
      closeEventSchema.parse({
        id: "e1",
        companyId: "company-a",
        type: "close.waiting_for_you",
        period: "2026-11",
        summary: "Needs answers.",
        at: "2026-12-01T09:00:00Z",
        question: "is this flour payment a duplicate?",
      }),
    ).toThrow();
  });

  it("asks for confirmation and does nothing until it gets one", async () => {
    const { rpcDeps, call, approvals } = await setup();
    const first = answerOf(await handleMcp(call("approve_close", { intentId: "intent-1" }), rpcDeps(reviewerA)));
    expect(first.structuredContent?.needsConfirmation).toBe(true);
    expect(first.structuredContent?.requestState).toBeTruthy();
    expect(first.structuredContent?.fallbackCode).toMatch(/^\d{6}$/);
    expect(await approvals.has("company-a", "intent-1")).toBe(false);

    const second = answerOf(
      await handleMcp(call("approve_close", { intentId: "intent-1", requestState: String(first.structuredContent?.requestState) }), rpcDeps(reviewerA)),
    );
    expect(second.structuredContent?.approved).toBe("intent-1");
    expect(await approvals.has("company-a", "intent-1")).toBe(true);
  });

  it("refuses a sealed state replayed by another person, for another company, with changed arguments, or after expiry", async () => {
    const { rpcDeps, call, confirmations, advance } = await setup();
    const requested = await confirmations.request(reviewerA, "approve_close", { intentId: "intent-2" }, "Approve?");
    const ownerBRequest = await confirmations.request(ownerB, "approve_close", { intentId: "intent-b" }, "Approve?");

    await expect(confirmations.confirm(ownerB, requested.requestState, "approve_close", { intentId: "intent-2" })).rejects.toMatchObject({ code: "not-yours" });
    await expect(confirmations.confirm(reviewerA, ownerBRequest.requestState, "approve_close", { intentId: "intent-b" })).rejects.toMatchObject({ code: "not-yours" });
    await expect(confirmations.confirm(reviewerA, requested.requestState, "approve_close", { intentId: "intent-other" })).rejects.toMatchObject({ code: "changed" });
    advance(11 * 60 * 1000);
    await expect(confirmations.confirm(reviewerA, requested.requestState, "approve_close", { intentId: "intent-2" })).rejects.toMatchObject({ code: "expired" });

    // The token is sealed: editing its body is refused, not trusted.
    const [body, signature] = requested.requestState.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body!, "base64url").toString()), userId: "owner-b" })).toString("base64url");
    expect(() => openConfirmation("test-confirmation-secret", `${forged}.${signature}`, new Date("2026-12-01T09:00:00Z"))).toThrow(/not signed by us/);

    // A used code is refused the second time.
    const codeRequest = await confirmations.request(reviewerA, "approve_close", { intentId: "intent-3" }, "Approve?");
    await confirmations.confirmByCode(reviewerA, codeRequest.fallbackCode, "approve_close", { intentId: "intent-3" });
    await expect(confirmations.confirmByCode(reviewerA, codeRequest.fallbackCode, "approve_close", { intentId: "intent-3" })).rejects.toMatchObject({ code: "replayed" });
    expect(rpcDeps).toBeTruthy();
    expect(call).toBeTruthy();
  });

  it("gives one message for an unknown code and for someone else's code (F5)", async () => {
    const { confirmations } = await setup();
    const other = await confirmations.request(ownerB, "approve_close", { intentId: "intent-b2" }, "Approve?");
    const capture = async (code: string) => {
      try {
        await confirmations.confirmByCode(reviewerA, code, "approve_close", { intentId: "intent-b2" });
      } catch (error) {
        return { code: (error as { code?: string }).code, message: (error as Error).message };
      }
      throw new Error("expected a refusal");
    };
    const unknown = await capture("000000");
    const someoneElses = await capture(other.fallbackCode);
    expect(unknown).toEqual(someoneElses);
    expect(unknown.code).toBe("bad-code");
  });

  it("works the two-call fallback for an app without elicitation", async () => {
    const { rpcDeps, call } = await setup();
    const first = answerOf(await handleMcp(call("approve_close", { intentId: "intent-4" }), rpcDeps(reviewerA)));
    const code = String(first.structuredContent?.fallbackCode);
    const second = answerOf(await handleMcp(call("approve_close", { intentId: "intent-4", confirmationCode: code }), rpcDeps(reviewerA)));
    expect(second.structuredContent?.approved).toBe("intent-4");
  });

  it("stops the Workflow before the approval when the reviewer is demoted mid-run", async () => {
    const { close, memberships, delivered } = await setup();
    await close.start("company-a", "2026-11", { userId: "owner-a" });
    await close.ownerAnswered("company-a", "2026-11", "it is a split payment");
    expect((await close.inspect("company-a", "2026-11"))?.status).toBe("waiting-review");

    await memberships.remove("reviewer-a", "company-a");
    const state = await close.reviewed("company-a", "2026-11", "approved", { userId: "reviewer-a" });
    expect(state?.status).toBe("stopped");
    expect(state?.reason).toMatch(/removed or demoted/);
    expect(delivered).toEqual([]);
  });
});
