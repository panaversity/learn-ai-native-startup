import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Coordinator, memoryCoordinatorStore } from "../src/workflow/coordinator.js";
import { MonthlyClose, memoryWorkflowStore } from "../src/workflow/monthly-close.js";
import { consumeOutbox, memoryOutboxStore, writeWithOutbox } from "../src/workflow/outbox.js";
import { handleWebEvent, verifyWebhookSignature } from "../src/workflow/webhook.js";

function setup(overrides: { stopDuringReconcile?: boolean } = {}) {
  const store = memoryWorkflowStore();
  const coordinator = new Coordinator(memoryCoordinatorStore(), () => new Date("2026-12-19T10:00:00Z"));
  let clock = new Date("2026-12-19T10:00:00Z");
  const now = () => clock;
  const advance = (ms: number) => {
    clock = new Date(clock.getTime() + ms);
  };
  const posted: string[] = [];
  const close = new MonthlyClose({
    store,
    now,
    coordinator,
    reviewTimeoutMs: 60_000,
    steps: {
      async reconcile() {
        if (overrides.stopDuringReconcile) await coordinator.stop("company-a");
        return { accounts: 2 };
      },
      async postMatches(state) {
        posted.push(`${state.companyId}:${state.period}`);
        return { posted: 1 };
      },
      async collectExceptions() {
        return { question: "is this flour payment a duplicate?" };
      },
      async deliverReports() {
        posted.push(`delivered:${posted.length}`);
      },
    },
  });
  return { close, coordinator, advance, posted, store };
}

const SECRET = "webhook-secret";

describe("the MonthlyClose workflow", () => {
  it("uses a stable process id: starting twice starts one process", async () => {
    const { close, posted } = setup();
    await close.start("company-a", "2026-11");
    await close.start("company-a", "2026-11");
    expect(posted.filter((p) => p.startsWith("company-a"))).toHaveLength(1);
  });

  it("moves to waiting for the owner, then for the review, from events only", async () => {
    const { close } = setup();
    await close.start("company-a", "2026-11");
    const afterOwner = await close.ownerAnswered("company-a", "2026-11", "not a duplicate");
    expect(afterOwner!.status).toBe("waiting-review");
    const afterReview = await close.reviewed("company-a", "2026-11", "approved");
    expect(afterReview!.status).toBe("done");
  });

  it("ignores a second copy of the same event (accepted once)", async () => {
    const { close } = setup();
    await close.start("company-a", "2026-11");
    await close.ownerAnswered("company-a", "2026-11", "not a duplicate");
    const second = await close.ownerAnswered("company-a", "2026-11", "not a duplicate");
    expect(second!.status).toBe("waiting-review");
    expect(second!.events.filter((e) => e.type === "owner_answered")).toHaveLength(1);
  });

  it("ends with a clear state when the review never comes", async () => {
    const { close, advance } = setup();
    await close.start("company-a", "2026-11");
    await close.ownerAnswered("company-a", "2026-11", "ok");
    advance(120_000);
    const expired = await close.expireReview("company-a", "2026-11");
    expect(expired!.status).toBe("timed-out");
    expect(expired!.reason).toMatch(/did not answer/);
  });

  it("stops new work with the stop switch, but a running step finishes", async () => {
    const { close, posted } = setup({ stopDuringReconcile: true });
    const state = await close.start("company-a", "2026-11");
    // reconcile finished and was recorded; the next step never ran.
    expect(state.steps.find((s) => s.name === "reconcile")?.status).toBe("done");
    expect(posted).toHaveLength(0);
  });

  it("puts one correlation id on every step and event of a close, and a different id on another close", async () => {
    const { close } = setup();
    const first = await close.start("company-a", "2026-11");
    await close.ownerAnswered("company-a", "2026-11", "not a duplicate");
    const done = await close.reviewed("company-a", "2026-11", "approved");
    const second = await close.start("company-a", "2026-12");

    const state = done!;
    expect(state.correlationId).toMatch(/^job-/);
    expect(state.correlationId).not.toBe(second.correlationId);
    expect(state.steps.length).toBeGreaterThan(0);
    expect(state.events.length).toBeGreaterThan(0);
    expect(state.steps.every((s) => s.correlationId === state.correlationId)).toBe(true);
    expect(state.events.every((e) => e.correlationId === state.correlationId)).toBe(true);
    // Re-reading the same close keeps its id.
    expect((await close.inspect("company-a", "2026-11"))?.correlationId).toBe(first.correlationId);
  });

  it("cannot change another company's process with an event", async () => {
    const { close } = setup();
    await close.start("company-a", "2026-11");
    const before = await close.inspect("company-a", "2026-11");
    await close.ownerAnswered("company-b", "2026-11", "an event for another company");
    const after = await close.inspect("company-a", "2026-11");
    expect(after?.status).toBe(before?.status);
    expect(after?.events).toHaveLength(before?.events.length ?? 0);
  });
});

describe("the signed web event", () => {
  it("refuses a bad signature", async () => {
    const seen = new Set<string>();
    const result = await handleWebEvent(
      { headers: { "x-signature": "deadbeef" }, body: JSON.stringify({ id: "ev-1", companyId: "company-a", period: "2026-11" }) },
      { secret: SECRET, acceptOnce: async (id) => (seen.has(id) ? false : (seen.add(id), true)), start: async () => {} },
    );
    expect(result.status).toBe(401);
  });

  it("accepts the same event only once", async () => {
    const started: string[] = [];
    const seen = new Set<string>();
    const body = JSON.stringify({ id: "ev-2", companyId: "company-a", period: "2026-11" });
    const deps = {
      secret: SECRET,
      acceptOnce: async (id: string) => (seen.has(id) ? false : (seen.add(id), true)),
      start: async (companyId: string) => {
        started.push(companyId);
      },
    };
    const signature = sign(SECRET, body);
    const first = await handleWebEvent({ headers: { "x-signature": signature }, body }, deps);
    const second = await handleWebEvent({ headers: { "x-signature": signature }, body }, deps);
    expect(first.body).toMatchObject({ accepted: true });
    expect(second.body).toMatchObject({ accepted: false, duplicate: true });
    expect(started).toEqual(["company-a"]);
  });

  it("validates even a signed body: a malformed event is refused, not started", async () => {
    const started: string[] = [];
    const deps = { secret: SECRET, acceptOnce: async () => true, start: async (companyId: string) => void started.push(companyId) };

    const hostile = JSON.stringify({ id: "ev-3", companyId: "../../company-b", period: "2026-11" });
    const hostileResult = await handleWebEvent({ headers: { "x-signature": sign(SECRET, hostile) }, body: hostile }, deps);
    expect(hostileResult.status).toBe(400);

    const extra = JSON.stringify({ id: "ev-4", companyId: "company-a", period: "2026-11", companyIdAgain: "company-b" });
    const extraResult = await handleWebEvent({ headers: { "x-signature": sign(SECRET, extra) }, body: extra }, deps);
    expect(extraResult.status).toBe(400);

    const broken = "{not json";
    const brokenResult = await handleWebEvent({ headers: { "x-signature": sign(SECRET, broken) }, body: broken }, deps);
    expect(brokenResult.status).toBe(400);

    expect(started).toEqual([]);
  });
});

function sign(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

describe("the outbox", () => {
  it("writes the event with the change, or neither", async () => {
    const store = memoryOutboxStore();
    await expect(
      writeWithOutbox(store, async () => {
        throw new Error("the change failed");
      }, { id: "o-1", companyId: "company-a", event: "order_changed", payload: {}, consumedAt: null }),
    ).rejects.toThrow(/change failed/);
    expect(await store.pending("company-a")).toHaveLength(0);
  });

  it("accepts each event once, even if the consumer fails and it is redelivered", async () => {
    const store = memoryOutboxStore();
    await writeWithOutbox(store, async () => {}, { id: "o-2", companyId: "company-a", event: "order_changed", payload: {}, consumedAt: null });
    let calls = 0;
    await expect(
      consumeOutbox(store, "company-a", async () => {
        calls += 1;
        throw new Error("consumer down");
      }),
    ).rejects.toThrow(/consumer down/);
    await consumeOutbox(store, "company-a", async () => {
      calls += 1;
    });
    expect(calls).toBe(2); // it was retried...
    expect(await store.pending("company-a")).toHaveLength(0); // ...and accepted once
  });
});
