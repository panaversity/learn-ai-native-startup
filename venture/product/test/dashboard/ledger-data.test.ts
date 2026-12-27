// Step 38: the real dashboard data adapter. The company always comes from the
// verified caller; company A never sees company B's case file, books or usage.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { CaseFile } from "../../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../../src/casefile/store.js";
import { Door, memoryDoorStores } from "../../src/dsor/door.js";
import { fakeAdapter } from "../../src/dsor/adapters/fake.js";
import { memoryUsageStore, recordUsage } from "../../src/usage/usage.js";
import {
  PART_QUERIES,
  buildDashboard,
  buildStatusScreen,
  costFromUsage,
  dashboardTextAnswer,
  ledgerDashboardData,
  renderDashboardScreen,
  spendFromTransactions,
} from "../../src/dashboard/index.js";
import type { TransactionRow } from "../../src/dsor/port.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };
const now = () => new Date("2026-12-21T09:00:00Z");

async function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const transactions: TransactionRow[] = [
    { companyId: "company-a", id: "t-a1", date: "2026-11-03", description: "A Flour Mill", amountMinor: 5_000n, currency: "PKR" },
    { companyId: "company-a", id: "t-a2", date: "2026-11-09", description: "A Flour Mill", amountMinor: 2_500n, currency: "PKR" },
    // A credit is negative: it must not reduce A's spend.
    { companyId: "company-a", id: "t-a3", date: "2026-11-10", description: "A Flour Mill", amountMinor: -1_000n, currency: "PKR" },
    { companyId: "company-b", id: "t-b1", date: "2026-11-04", description: "B-ONLY Sugar Traders", amountMinor: 900_000n, currency: "PKR" },
  ];
  const port = fakeAdapter({ accounts: [], transactions });
  const memberships = stores.memberships([
    { userId: "owner-a", companyId: "company-a", role: "owner" },
    { userId: "owner-b", companyId: "company-b", role: "owner" },
  ]);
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
  const caseFile = new CaseFile(memoryCaseFileStore(), now);
  for (const caller of [ownerA, ownerB]) {
    const matter = await caseFile.openMatter(caller, "2026-11");
    await caseFile.record(caller, matter.id, {
      kind: "claim",
      text: caller.companyId === "company-a" ? "question asked: is this flour payment a duplicate?" : "question asked: B-ONLY question about rent",
      channel: "model",
      occurredAt: now().toISOString(),
    });
  }
  const usage = memoryUsageStore();
  const base = { kind: "answer" as const, model: "gemini-3.1-flash-lite", tokensIn: 10, tokensOut: 5, reviewMinutes: 0, outcome: "accepted" as const };
  await recordUsage(ownerA, { ...base, jobId: "job-a1", costMicroUsd: 1_234 }, usage, now);
  await recordUsage(ownerA, { ...base, jobId: "job-a2", costMicroUsd: 766 }, usage, now);
  await recordUsage(ownerB, { ...base, jobId: "job-b1", costMicroUsd: 999_999 }, usage, now);
  return { door, caseFile, usage };
}

const layout = [
  { part: "status_board", query: "close_status" },
  { part: "list", query: "open_questions" },
  { part: "breakdown", query: "spend_by_supplier" },
  { part: "total", query: "monthly_cost" },
] as const;

describe("the real dashboard data adapter", () => {
  it("shows A its own case file, books and usage - and never B's", async () => {
    const { door, caseFile, usage } = await setup();
    const data = ledgerDashboardData({ caseFile, door, usage, now });
    const payload = await buildDashboard(ownerA, [...layout], "2026-11", {
      data,
      companyName: async () => "Sunrise Bakery",
      now,
    });
    const shown = JSON.stringify(payload) + renderDashboardScreen(payload);
    // A's own data is there.
    expect(shown).toContain("is this flour payment a duplicate?");
    expect(shown).toContain("A Flour Mill");
    expect(shown).toContain("0.002000 USD"); // A's two rows: 1,234 + 766 micro-USD
    // B's data is nowhere: not the question, not the supplier, not the cost.
    expect(shown).not.toContain("B-ONLY");
    expect(shown).not.toContain("B-ONLY Sugar Traders");
    expect(shown).not.toContain("0.999999");
    expect(shown).not.toContain("Other Bakery");
  });

  it("says not available instead of showing a made-up number", async () => {    const { door, caseFile } = await setup();
    // No usage store: the deployment cannot measure cost.
    const data = ledgerDashboardData({ caseFile, door, now });
    const payload = await buildDashboard(ownerA, [{ part: "total", query: "monthly_cost" }], "2026-11", {
      data,
      companyName: async () => "Sunrise Bakery",
      now,
    });
    const text = dashboardTextAnswer(payload);
    expect(text).toContain("not available");
    expect(text).toContain("No usage is recorded");
    // The "not available" line itself carries no figure at all.
    const line = text.split("\n").find((l) => l.includes("not available")) ?? "";
    expect(line).not.toMatch(/\d/);
  });

  it("rebuilds the status screen from the same parts", async () => {
    const { door, caseFile, usage } = await setup();
    const data = ledgerDashboardData({ caseFile, door, usage, now });
    const { text, payload } = await buildStatusScreen(ownerA, "2026-11", { data, companyName: async () => "Sunrise Bakery", now });
    expect(payload.parts.map((part) => part.part)).toEqual(["status_board", "list", "total"]);
    expect(text).toContain("Close status for 2026-11");
    expect(text).toContain("is this flour payment a duplicate?");
    expect(text).not.toContain("B-ONLY");
    for (const part of payload.parts) expect(PART_QUERIES[part.part]).toContain(part.query);
  });
});

describe("the exact arithmetic", () => {
  it("counts only money out, per supplier and currency, never summing two currencies", () => {
    const spend = spendFromTransactions([
      { companyId: "company-a", id: "1", date: "2026-11-01", description: "Flour", amountMinor: 100n, currency: "PKR" },
      { companyId: "company-a", id: "2", date: "2026-11-02", description: "Flour", amountMinor: 50n, currency: "PKR" },
      { companyId: "company-a", id: "3", date: "2026-11-03", description: "Flour", amountMinor: -30n, currency: "PKR" },
      { companyId: "company-a", id: "4", date: "2026-11-04", description: "Flour", amountMinor: 7n, currency: "USD" },
    ]);
    expect(spend.currency).toBe("mixed, each row labelled");
    expect(spend.rows).toEqual([
      { supplier: "Flour (PKR)", amount: "1.50" },
      { supplier: "Flour (USD)", amount: "0.07" },
    ]);
  });

  it("formats micro-USD without a float and keeps the monthly sums exact", () => {
    const cost = costFromUsage(
      [
        { id: "u1", companyId: "company-a", jobId: "j", kind: "answer", model: "m", tokensIn: 1, tokensOut: 1, costMicroUsd: 1_234, reviewMinutes: 0, outcome: "accepted", at: "2026-12-01T10:00:00Z" },
        { id: "u2", companyId: "company-a", jobId: "j", kind: "answer", model: "m", tokensIn: 1, tokensOut: 1, costMicroUsd: 1, reviewMinutes: 0, outcome: "accepted", at: "2026-12-02T10:00:00Z" },
        { id: "u3", companyId: "company-a", jobId: "j", kind: "answer", model: "m", tokensIn: 1, tokensOut: 1, costMicroUsd: 500_000, reviewMinutes: 0, outcome: "accepted", at: "2026-11-20T10:00:00Z" },
      ],
      new Date("2026-12-21T09:00:00Z"),
    );
    expect(cost.thisMonth).toBe("0.001235");
    expect(cost.lastMonth).toBe("0.500000");
    expect(cost.delta).toBe("-0.498765");
    expect(cost.jobs).toBe(3);
  });
});
