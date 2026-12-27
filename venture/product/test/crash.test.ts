// Injected-exception crash tests (local, deterministic).
// These prove the code's replay logic when an exception is thrown at a chosen
// point. They do NOT prove real crash durability: no process dies here, no
// Durable Object is evicted and no Workflow retries. The real kill test is in
// docs/crash-test-plan.md and has not run.

import { describe, expect, it } from "vitest";
import type { Caller } from "../src/core/context.js";
import { fakeAdapter } from "../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../src/dsor/door.js";
import { Coordinator, memoryCoordinatorStore } from "../src/workflow/coordinator.js";
import {
  MonthlyClose,
  memoryWorkflowStore,
  type CloseState,
  type WorkflowStore,
} from "../src/workflow/monthly-close.js";
import { consumeOutbox, memoryOutboxStore, writeWithOutbox } from "../src/workflow/outbox.js";

const owner: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
const entry = { date: "2026-11-02", description: "FLOUR", amountMinor: 42_500n, currency: "PKR", category: "5100" };
const now = () => new Date("2026-12-19T10:00:00Z");

// A store that throws once, at the first save whose state matches. The throw
// stands in for the process dying after the side effect but before the save.
function crashOnce(inner: WorkflowStore, when: (state: CloseState) => boolean): WorkflowStore & { crashed(): boolean } {
  let crashed = false;
  return {
    crashed: () => crashed,
    load: (id) => inner.load(id),
    async save(id, state) {
      if (!crashed && when(state)) {
        crashed = true;
        throw new Error("injected crash: died after the side effect, before the save");
      }
      await inner.save(id, state);
    },
  };
}

function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships: stores.memberships([{ userId: "user-a", companyId: "company-a", role: "owner" }]),
    rules: stores.rules({ approvalThresholdMinor: 10_000_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions: stores.decisions(),
    intents: stores.intents(),
    evidence: stores.evidence(),
    now,
  });
  const memory = memoryWorkflowStore();
  const coordinator = new Coordinator(memoryCoordinatorStore(), now);
  const delivered: string[] = [];
  const postAttempts = { count: 0 };
  const close = (store: WorkflowStore) =>
    new MonthlyClose({
      store,
      now,
      coordinator,
      reviewTimeoutMs: 60_000,
      steps: {
        async reconcile() {
          return { accounts: 0 };
        },
        async postMatches(state) {
          // The real side effect goes through the door with a stable key.
          postAttempts.count += 1;
          return door.execute(owner, { kind: "post_entries", entries: [entry] }, `close:${state.companyId}:${state.period}:post`);
        },
        async collectExceptions() {
          return { question: "is this flour payment a duplicate?" };
        },
        async deliverReports(state) {
          const key = `close:${state.companyId}:${state.period}:deliver`;
          if (!delivered.includes(key)) delivered.push(key);
          return { delivered: key };
        },
      },
    });
  return { close, memory, port, delivered, postAttempts };
}

describe("injected exceptions (local, deterministic - not real crash durability)", () => {
  it("a throw after posting, before the step was saved, re-runs the step but posts once", async () => {
    const { close, memory, port, postAttempts } = setup();
    const store = crashOnce(memory, (s) => s.steps.some((x) => x.name === "post_matches" && x.status === "done"));

    await expect(close(store).start("company-a", "2026-11")).rejects.toThrow(/injected crash/);
    expect(store.crashed()).toBe(true); // the throw happened at the intended point
    expect(port.postedEntries()).toHaveLength(1);

    const resumed = await close(store).start("company-a", "2026-11");
    expect(resumed.status).toBe("waiting-owner");
    // The step ran twice (the save was lost, so the attempt counter went with it),
    // but the door's key returned the saved result: one posted entry, not two.
    expect(postAttempts.count).toBe(2);
    expect(port.postedEntries()).toHaveLength(1);
    expect(resumed.processId).toBe("company:company-a:close:2026-11");
  });

  it("a throw after delivery, before the review was saved, re-runs the review but delivers once", async () => {
    const { close, memory, delivered } = setup();
    await close(memory).start("company-a", "2026-11");
    await close(memory).ownerAnswered("company-a", "2026-11", "not a duplicate");

    const store = crashOnce(memory, (s) => s.steps.some((x) => x.name === "deliver_reports" && x.status === "done"));
    await expect(close(store).reviewed("company-a", "2026-11", "approved")).rejects.toThrow(/injected crash/);
    expect(store.crashed()).toBe(true);
    expect(delivered).toHaveLength(1);

    const resumed = await close(store).reviewed("company-a", "2026-11", "approved");
    expect(resumed?.status).toBe("done");
    // The workflow re-runs a step whose save was lost. Exactly-once here comes from
    // the keyed delivery in the step (as the door keys posts), not from MonthlyClose.
    expect(delivered).toHaveLength(1);
  });

  it("the outbox redelivers after a consumer throw, so the consumer's effect must be keyed", async () => {
    const store = memoryOutboxStore();
    await writeWithOutbox(store, async () => {}, {
      id: "o-1",
      companyId: "company-a",
      event: "close_delivered",
      payload: {},
      consumedAt: null,
    });
    const applied = new Map<string, number>();
    const apply = async (row: { id: string }) => {
      const times = (applied.get(row.id) ?? 0) + 1;
      applied.set(row.id, times);
      if (times === 1) throw new Error("the consumer died after applying the change");
    };

    await expect(consumeOutbox(store, "company-a", apply)).rejects.toThrow(/died/);
    expect(await store.pending("company-a")).toHaveLength(1); // still pending: it will be redelivered

    await consumeOutbox(store, "company-a", apply);
    expect(applied.get("o-1")).toBe(2); // the consumer saw the event twice...
    expect(await store.pending("company-a")).toHaveLength(0); // ...so its effect must be keyed
  });
});
