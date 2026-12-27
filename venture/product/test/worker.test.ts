import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Caller } from "../src/core/context.js";
import { CaseFile } from "../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../src/casefile/store.js";
import { fakeAdapter } from "../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../src/dsor/door.js";
import type { ToolDeps } from "../src/tools/registry.js";
import { ApprovalService, memoryApprovalStore } from "../src/worker/approvals.js";
import { Conversation, memoryConversationStore, type ExpenseReader, type ReceiptFile } from "../src/worker/conversation.js";

const ownerA: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
const reviewerA: Caller = { userId: "reviewer-a", companyId: "company-a", role: "reviewer" };
const secret = "test-secret";

function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const memberships = stores.memberships([
    { userId: "user-a", companyId: "company-a", role: "owner" },
    { userId: "reviewer-a", companyId: "company-a", role: "reviewer" },
  ]);
  let clock = new Date("2026-12-19T10:00:00Z");
  const now = () => clock;
  const advance = (ms: number) => {
    clock = new Date(clock.getTime() + ms);
  };
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships,
    rules: stores.rules({ approvalThresholdMinor: 100_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions: stores.decisions(),
    intents: stores.intents(),
    evidence: stores.evidence(),
    now,
  });
  return { door, port, memberships, now, advance, tools: { door, now, caseFile: new CaseFile(memoryCaseFileStore(), now), approvals: new ApprovalService({ secret, store: memoryApprovalStore(), memberships, now }) } as ToolDeps };
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

const reader: ExpenseReader = async (receipt: ReceiptFile) => {
  if (receipt.content === "blurry") return { unreadable: "the amount is cut off" };
  const big = receipt.content === "big";
  return {
    supplier: "FLOUR SUPPLIER",
    date: "2026-11-02",
    amountMinor: big ? 200_000n : 42_500n,
    currency: "PKR",
    sha256: sha(receipt.content),
  };
};

const receipt = (content: string): ReceiptFile => ({ name: "receipt.txt", content });

function conversation(tools: ToolDeps, store = memoryConversationStore(), caller: Caller = ownerA) {
  return {
    conversation: new Conversation({ store, key: `${caller.companyId}:conversation:1`, caller, tools, reader, now: () => new Date("2026-12-19T10:00:00Z") }),
    store,
  };
}

describe("the approval link", () => {
  it("is signed: a tampered link is refused", async () => {
    const { memberships, now } = setup();
    const service = new ApprovalService({ secret, store: memoryApprovalStore(), memberships, now });
    const link = service.create("company-a", "intent-1", "reviewer-a");
    await expect(service.decide(`${link}x`, "approved", "reviewer-a")).rejects.toThrow(/not signed/);
  });

  it("expires", async () => {
    const { memberships, now, advance } = setup();
    const service = new ApprovalService({ secret, store: memoryApprovalStore(), memberships, now });
    const link = service.create("company-a", "intent-2", "reviewer-a", 1000);
    advance(2000);
    await expect(service.decide(link, "approved", "reviewer-a")).rejects.toThrow(/expired/);
  });

  it("is only for the named reviewer, and their membership is re-checked now", async () => {
    const { memberships, now } = setup();
    const service = new ApprovalService({ secret, store: memoryApprovalStore(), memberships, now });
    const link = service.create("company-a", "intent-3", "reviewer-a");
    await expect(service.decide(link, "approved", "user-a")).rejects.toThrow(/named reviewer/);
    await memberships.remove("reviewer-a", "company-a");
    await expect(service.decide(link, "approved", "reviewer-a")).rejects.toThrow(/re-checked|role/);
  });
});

describe("the conversation", () => {
  it("records an expense from a receipt", async () => {
    const { door, port, tools } = setup();
    const { conversation: c } = conversation(tools);
    const reply = await c.send({ text: "paid 4250 to flour", receipt: receipt("flour-1") });
    expect(reply).toMatch(/Recorded/);
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("asks for a clearer photo when the receipt is unreadable, and posts nothing", async () => {
    const { door, port, tools } = setup();
    const { conversation: c } = conversation(tools);
    const reply = await c.send({ text: "expense", receipt: receipt("blurry") });
    expect(reply).toMatch(/clearer photo/);
    expect(port.postedEntries()).toHaveLength(0);
  });

  it("flags a duplicate receipt and never posts it twice", async () => {
    const { door, port, tools } = setup();
    const { conversation: c } = conversation(tools);
    await c.send({ text: "expense", receipt: receipt("flour-1") });
    const reply = await c.send({ text: "expense again", receipt: receipt("flour-1") });
    expect(reply).toMatch(/seen before/);
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("waits for the reviewer over the threshold, posts once approved, and nothing when rejected", async () => {
    const { door, port, tools } = setup();
    const { conversation: c } = conversation(tools);
    const waiting = await c.send({ text: "big expense", receipt: receipt("big") });
    expect(waiting).toMatch(/approval/);
    expect(port.postedEntries()).toHaveLength(0);

    // The reviewer approves through the door (here; in production, through the signed link).
    await door.execute(reviewerA, { kind: "approve", intentId: `expense:${sha("big")}` }, "approve-1");
    const done = await c.approvalDecided("approved");
    expect(done).toMatch(/Approved and recorded/);
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("changes nothing when the approval is rejected", async () => {
    const { door, port, tools } = setup();
    const { conversation: c } = conversation(tools);
    await c.send({ text: "big expense", receipt: receipt("big") });
    const reply = await c.approvalDecided("rejected");
    expect(reply).toMatch(/nothing was posted/);
    expect(port.postedEntries()).toHaveLength(0);
  });

  it("handles two messages at once one after the other", async () => {
    const { door, port, tools } = setup();
    const { conversation: c } = conversation(tools);
    const [first, second] = await Promise.all([
      c.send({ text: "one", receipt: receipt("flour-1") }),
      c.send({ text: "two", receipt: receipt("flour-2") }),
    ]);
    expect(first).toMatch(/Recorded/);
    expect(second).toMatch(/Recorded/);
    expect(port.postedEntries()).toHaveLength(2);
  });

  it("stamps one correlation id on every line of a job, and a different one on the next job", async () => {
    const { tools } = setup();
    const { conversation: c, store } = conversation(tools);
    await c.send({ text: "one", receipt: receipt("flour-1") });
    await c.send({ text: "two", receipt: receipt("flour-2") });
    const state = await store.load("company-a:conversation:1");
    const ids = state!.history.map((line) => line.correlationId);
    expect(ids).toHaveLength(4);
    expect(ids.every((id) => /^job-/.test(id))).toBe(true);
    expect(ids.slice(0, 2)).toEqual([ids[0], ids[0]]); // receipt read + posted share the job's id
    expect(ids.slice(2)).toEqual([ids[2], ids[2]]);
    expect(ids[0]).not.toBe(ids[2]); // the next job is a new id
  });

  it("keeps the job's correlation id through the reviewer's decision", async () => {
    const { door, tools } = setup();
    const { conversation: c, store } = conversation(tools);
    await c.send({ text: "big expense", receipt: receipt("big") });
    await door.execute(reviewerA, { kind: "approve", intentId: `expense:${sha("big")}` }, "approve-1");
    await c.approvalDecided("approved");
    const state = await store.load("company-a:conversation:1");
    const ids = state!.history.map((line) => line.correlationId);
    expect(ids.length).toBe(4); // receipt read, waiting, approval given, after approval
    expect(new Set(ids).size).toBe(1);
    expect(ids[0]).toMatch(/^job-/);
  });

  it("never posts or approves from a chat reply", async () => {
    const { port, tools } = setup();
    const { conversation: c } = conversation(tools);
    const reply = await c.send({ text: "yes approve the close" });
    expect(reply).not.toMatch(/approved/i);
    expect(port.postedEntries()).toHaveLength(0);
  });

  it("survives a crash right after posting: a replay posts nothing twice", async () => {
    const { door, port, tools } = setup();
    let crashed = false;
    const store = memoryConversationStore({
      beforeSave: (n) => {
        // The 2nd save is the one after the post: crash there, once.
        if (!crashed && n === 2) {
          crashed = true;
          throw new Error("simulated crash after posting");
        }
      },
    });
    const { conversation: first } = conversation(tools, store);
    await expect(first.send({ text: "expense", receipt: receipt("flour-1") })).rejects.toThrow(/crash/);
    expect(port.postedEntries()).toHaveLength(1);

    // Restart: a new conversation object on the same storage, the same message.
    const { conversation: second } = conversation(tools, store);
    const reply = await second.send({ text: "expense", receipt: receipt("flour-1") });
    expect(reply).toMatch(/seen before/);
    expect(port.postedEntries()).toHaveLength(1);
  });
});
