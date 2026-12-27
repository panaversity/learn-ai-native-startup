import { describe, expect, it } from "vitest";
import type { Caller } from "../src/core/context.js";
import { fakeAdapter } from "../src/dsor/adapters/fake.js";
import { nativeNeonAdapter, type SqlClient } from "../src/dsor/adapters/native-neon.js";
import { runPortContract } from "../src/dsor/contract.js";
import { memoryDoorStores, Door } from "../src/dsor/door.js";

const ownerA: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
const viewerA: Caller = { userId: "viewer-a", companyId: "company-a", role: "viewer" };

function setup(options: { adapterThrows?: boolean; approvalTtlMs?: number; memberships?: Array<{ userId: string; companyId: string; role: "owner" | "reviewer" | "viewer" }> } = {}) {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter(
    {
      accounts: [{ companyId: "company-a", code: "5100", name: "Ingredients" }],
      transactions: [
        { companyId: "company-a", id: "t-a", date: "2026-11-02", description: "FLOUR", amountMinor: 425_000n, currency: "PKR" },
        { companyId: "company-b", id: "t-b", date: "2026-11-02", description: "SECRET B", amountMinor: 999_999n, currency: "PKR" },
      ],
    },
    options.adapterThrows ? () => { throw new Error("network down after the call"); } : undefined,
  );
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships: stores.memberships(
      options.memberships ?? [
        { userId: "user-a", companyId: "company-a", role: "owner" },
        { userId: "viewer-a", companyId: "company-a", role: "viewer" },
      ],
    ),
    rules: stores.rules({ approvalThresholdMinor: 100_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions: stores.decisions(),
    intents: stores.intents(),
    evidence: stores.evidence(),
    now: () => new Date("2026-12-19T10:00:00Z"),
    ...(options.approvalTtlMs !== undefined ? { approvalTtlMs: options.approvalTtlMs } : {}),
    trace: (event) => events.push(event),
  });
  return { door, events, port };
}

const entry = { date: "2026-11-02", description: "FLOUR", amountMinor: 42_500n, currency: "PKR", category: "5100" };

describe("the governed door", () => {
  it("[DSOR-EXE-02, DSOR-EXE-03a] records the decision before the port call, and the intent before a side effect", async () => {
    const { door, events } = setup();
    const outcome = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-1");
    expect(outcome.status).toBe("committed");
    const decision = events.indexOf("decision");
    const intent = events.indexOf("intent");
    const posted = events.indexOf("port.postEntries");
    expect(decision).toBeGreaterThanOrEqual(0);
    expect(decision).toBeLessThan(posted);
    expect(intent).toBeGreaterThanOrEqual(0);
    expect(intent).toBeLessThan(posted);
  });

  it("[DSOR-EXE-02] refuses a viewer, and records the refusal as a decision", async () => {
    const { door, events } = setup();
    const outcome = await door.execute(viewerA, { kind: "post_entries", entries: [entry] }, "key-2");
    expect(outcome.status).toBe("refused");
    expect(events).toContain("decision");
    expect(events).not.toContain("port.postEntries");
  });

  it("[DSOR-EXE-01a] re-checks the role in the database, not the caller's word", async () => {
    const { door } = setup({ memberships: [{ userId: "user-a", companyId: "company-a", role: "viewer" }] });
    const outcome = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-3");
    expect(outcome.status).toBe("refused");
  });

  it("[DSOR-IDM-01c] posts once for one idempotency key, however often it is called", async () => {
    const { door, port } = setup();
    const first = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-4");
    const second = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-4");
    expect(first.status).toBe("committed");
    expect(second.status).toBe("committed");
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("[DSOR-IDM-01b, DSOR-UNK-01a] reserves the key atomically: two concurrent copies post once, and the second settles as OUTCOME_UNKNOWN", async () => {
    const { door, port } = setup();
    const [first, second] = await Promise.all([
      door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-race"),
      door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-race"),
    ]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual(["committed", "outcome_unknown"]);
    expect(port.postedEntries()).toHaveLength(1);
    // Once the winner finishes, a retry replays its saved result; it never posts twice.
    const retry = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-race");
    expect(retry.status).toBe("committed");
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("gives ids that don't collide when two Worker isolates share the stores", async () => {
    const events: string[] = [];
    const stores = memoryDoorStores(events);
    const port = fakeAdapter({ accounts: [], transactions: [] });
    const memberships = stores.memberships([{ userId: "user-a", companyId: "company-a", role: "owner" }]);
    const decisions = stores.decisions();
    const isolate = () =>
      new Door({
        port,
        adapterFor: () => port,
        memberships,
        rules: stores.rules({ approvalThresholdMinor: 10_000_000n }),
        approvals: stores.approvals(),
        idempotency: stores.idempotency(),
        decisions,
        intents: stores.intents(),
        evidence: stores.evidence(),
        now: () => new Date("2026-12-19T10:00:00Z"),
      });
    await Promise.all([
      isolate().execute(ownerA, { kind: "post_entries", entries: [entry] }, "iso-1"),
      isolate().execute(ownerA, { kind: "post_entries", entries: [entry] }, "iso-2"),
    ]);
    const ids = decisions.rows.map((row) => row.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it("[DSOR-UNK-01a, DSOR-UNK-01b] never reports a claimed but unfinished side effect as success or failure", async () => {
    const { door, port } = setup({ adapterThrows: true });
    const first = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-pending");
    expect(first.status).toBe("outcome_unknown");
    expect(port.postedEntries()).toHaveLength(1); // it did happen, then the reply was lost
    const retry = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-pending");
    expect(retry.status).toBe("outcome_unknown"); // settled by reconciliation, never by a retry
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("[DSOR-EXE-01a] waits for an approval when the rules demand one, and proceeds once it exists", async () => {
    const { door, events } = setup();
    const big = { ...entry, amountMinor: 200_000n };
    const refused = await door.execute(ownerA, { kind: "post_entries", entries: [big] }, "key-5");
    expect(refused).toMatchObject({ status: "refused", code: "approval-required" });
    events.length = 0;
    await door.execute(ownerA, { kind: "approve", intentId: "key-5" }, "key-6");
    const approved = await door.execute(ownerA, { kind: "post_entries", entries: [big] }, "key-5");
    expect(approved.status).toBe("committed");
  });

  it("refuses an approval that was granted for different entries", async () => {
    const { door } = setup();
    const big = { ...entry, amountMinor: 200_000n };
    expect(await door.execute(ownerA, { kind: "post_entries", entries: [big] }, "key-bind")).toMatchObject({ status: "refused", code: "approval-required" });
    await door.execute(ownerA, { kind: "approve", intentId: "key-bind" }, "key-bind-approve");
    // The reviewer approved the 200,000 command; a different one under the same key is refused.
    const changed = { ...big, amountMinor: 300_000n };
    expect(await door.execute(ownerA, { kind: "post_entries", entries: [changed] }, "key-bind")).toMatchObject({ status: "refused", code: "approval-changed-command" });
  });

  it("refuses an approval with no recorded binding (a link minted for an arbitrary intent)", async () => {
    const { door } = setup();
    const big = { ...entry, amountMinor: 200_000n };
    await door.execute(ownerA, { kind: "approve", intentId: "key-unbound" }, "key-unbound-approve");
    expect(await door.execute(ownerA, { kind: "post_entries", entries: [big] }, "key-unbound")).toMatchObject({ status: "refused", code: "approval-not-bound" });
  });

  it("refuses an expired approval", async () => {
    const { door } = setup({ approvalTtlMs: -1000 });
    const big = { ...entry, amountMinor: 200_000n };
    expect(await door.execute(ownerA, { kind: "post_entries", entries: [big] }, "key-exp")).toMatchObject({ status: "refused", code: "approval-required" });
    await door.execute(ownerA, { kind: "approve", intentId: "key-exp" }, "key-exp-approve");
    expect(await door.execute(ownerA, { kind: "post_entries", entries: [big] }, "key-exp")).toMatchObject({ status: "refused", code: "approval-expired" });
  });

  it("refuses a command that mixes currencies instead of adding PKR to USD", async () => {
    const { door, port } = setup();
    const pkr = { ...entry, currency: "PKR", amountMinor: 50_000n };
    const usd = { ...entry, currency: "USD", amountMinor: 50_000n };
    const outcome = await door.execute(ownerA, { kind: "post_entries", entries: [pkr, usd] }, "key-mixed");
    expect(outcome).toMatchObject({ status: "refused", code: "mixed-currencies" });
    expect(port.postedEntries()).toHaveLength(0);
  });

  it("measures the approval threshold on the exposure, so a credit cannot hide a debit", async () => {
    const { door, port } = setup();
    const debit = { ...entry, amountMinor: 90_000n };
    const credit = { ...entry, amountMinor: -90_000n };
    // The net is zero; the exposure is 180,000, over the 100,000 threshold.
    const outcome = await door.execute(ownerA, { kind: "post_entries", entries: [debit, credit] }, "key-credit");
    expect(outcome).toMatchObject({ status: "refused", code: "approval-required" });
    expect(port.postedEntries()).toHaveLength(0);
  });

  it("[DSOR-EXE-01a] refuses a command that carries a company id (the company comes from the caller)", async () => {
    const { door } = setup();
    const outcome = await door.execute(ownerA, { kind: "post_entries", entries: [entry], companyId: "company-b" }, "key-7");
    expect(outcome.status).toBe("refused");
  });

  it("[DSOR-UNK-01a, DSOR-UNK-01b] reports OUTCOME_UNKNOWN, never success or failure, when the outcome can't be known", async () => {
    const { door } = setup({ adapterThrows: true });
    const outcome = await door.execute(ownerA, { kind: "post_entries", entries: [entry] }, "key-8");
    expect(outcome.status).toBe("outcome_unknown");
  });

  it("keeps money exact with a currency", async () => {
    const { door, port } = setup();
    // Under the approval threshold: this tests exactness, not the approval rule.
    const sum = { ...entry, amountMinor: 99_901n };
    await door.execute(ownerA, { kind: "post_entries", entries: [sum] }, "key-9");
    expect(port.postedEntries()[0]?.amountMinor).toBe(99_901n);
    expect(port.postedEntries()[0]?.currency).toBe("PKR");
  });
});

describe("the port contract, on every adapter", () => {
  // The fake adapter now; the native one needs the founder's Neon branch.
  runPortContract("fake", () => fakeAdapter({ accounts: [], transactions: [] }));

  const url = process.env.DATABASE_URL;
  (url ? it : it.skip)("native-neon sets the company on the transaction before every query", async () => {
    const calls: string[] = [];
    const client: SqlClient = {
      async transaction(companyId, fn) {
        calls.push(`set_config:${companyId}`);
        return fn({
          async query(text) {
            calls.push(text.trim().split(/\s+/)[0] ?? "");
            return { rows: [] };
          },
        });
      },
    };
    const adapter = nativeNeonAdapter(client);
    await adapter.listTransactions({ companyId: "company-a", userId: "u", role: "owner" }, "2026-11");
    expect(calls[0]).toBe("set_config:company-a");
    expect(calls.length).toBeGreaterThan(1);
  });
});

describe("approving once", () => {
  it("[DSOR-EXE-01a] claims the intent: a repeat is a replay and writes nothing", async () => {
    const { door, events } = setup();
    const first = await door.execute(ownerA, { kind: "approve", intentId: "intent-9" }, "approve:intent-9");
    expect(first.status).toBe("committed");
    const afterFirst = events.length;
    const second = await door.execute(ownerA, { kind: "approve", intentId: "intent-9" }, "approve:intent-9");
    expect(second).toMatchObject({ status: "committed", evidenceId: "replayed" });
    expect(events.length).toBe(afterFirst);
  });
});
