// Step 33: the retention policy and its scheduled deletion job.
// Proves one company's run deletes only its own expired rows, keeps fresh ones,
// never deletes under an undecided (proposal) policy, and records the deletion.
// No model, no network, made-up rows.

import { describe, expect, it } from "vitest";
import { memoryAuditStore, memoryRetentionPolicyStore, memoryRetentionTarget, runRetentionJob } from "../../src/compliance/index.js";
import type { DataClass, RetentionPolicy } from "../../src/compliance/index.js";

const now = () => new Date("2026-12-21T00:00:00Z");

function policy(dataClass: DataClass, keepDays: number, decidedBy: "founder" | "proposal" = "founder"): RetentionPolicy {
  return { dataClass, keepDays, reason: "test reason", decidedBy, updatedAt: "2026-12-21T00:00:00Z" };
}

describe("the scheduled deletion job", () => {
  it("deletes only expired rows of one company and keeps fresh ones", async () => {
    const usage = memoryRetentionTarget("usage", [
      { companyId: "company-a", id: "old-a", createdAt: "2026-01-01T00:00:00Z" }, // expired
      { companyId: "company-a", id: "fresh-a", createdAt: "2026-12-20T00:00:00Z" }, // fresh
      { companyId: "company-b", id: "old-b", createdAt: "2026-01-01T00:00:00Z" }, // expired, another company
    ]);
    const run = await runRetentionJob({ companies: ["company-a"], policies: [policy("usage", 180)], targets: [usage], now });
    expect(run.perCompany).toEqual([
      { companyId: "company-a", dataClass: "usage", cutAt: "2026-06-24T00:00:00.000Z", deleted: 1, remaining: 1 },
    ]);
    expect(usage.ids("company-a")).toEqual(["fresh-a"]);
    expect(usage.ids("company-b")).toEqual(["old-b"]); // not this run's company
  });

  it("a later run for the other company deletes its expired rows too", async () => {
    const usage = memoryRetentionTarget("usage", [
      { companyId: "company-a", id: "old-a", createdAt: "2026-01-01T00:00:00Z" },
      { companyId: "company-b", id: "old-b", createdAt: "2026-01-01T00:00:00Z" },
    ]);
    await runRetentionJob({ companies: ["company-b"], policies: [policy("usage", 180)], targets: [usage], now });
    expect(usage.ids("company-b")).toEqual([]);
    expect(usage.ids("company-a")).toEqual(["old-a"]);
  });

  it("never deletes under a policy that is still a proposal", async () => {
    const placeholders = memoryRetentionTarget("placeholder_mapping", [{ companyId: "company-a", id: "old", createdAt: "2020-01-01T00:00:00Z" }]);
    const run = await runRetentionJob({ companies: ["company-a"], policies: [policy("placeholder_mapping", 30, "proposal")], targets: [placeholders], now });
    expect(run.perCompany[0]!.skipped).toBe("policy is a proposal");
    expect(placeholders.ids("company-a")).toEqual(["old"]);
  });

  it("a data class with no policy is skipped, not given a default", async () => {
    const conversations = memoryRetentionTarget("conversation", [{ companyId: "company-a", id: "c1", createdAt: "2020-01-01T00:00:00Z" }]);
    const run = await runRetentionJob({ companies: ["company-a"], policies: [], targets: [conversations], now });
    expect(run.perCompany[0]!.skipped).toBe("no policy");
    expect(conversations.ids("company-a")).toEqual(["c1"]);
  });

  it("keeps a row exactly at the cutoff (only older than it goes)", async () => {
    // 180 days before 2026-12-21 is 2026-06-24; the job deletes rows < the cutoff.
    const usage = memoryRetentionTarget("usage", [{ companyId: "company-a", id: "edge", createdAt: "2026-06-24T00:00:00Z" }]);
    const run = await runRetentionJob({ companies: ["company-a"], policies: [policy("usage", 180)], targets: [usage], now });
    expect(run.perCompany[0]!.deleted).toBe(0);
    expect(usage.ids("company-a")).toEqual(["edge"]);
  });

  it("records a deletion in the audit log as a service action", async () => {
    const audit = memoryAuditStore();
    const usage = memoryRetentionTarget("usage", [{ companyId: "company-a", id: "old-a", createdAt: "2026-01-01T00:00:00Z" }]);
    await runRetentionJob({ companies: ["company-a"], policies: [policy("usage", 180)], targets: [usage], audit, now });
    const [event] = await audit.forCompany("company-a", "owner-a");
    expect(event!.action).toBe("deletion");
    expect(event!.actor).toBe("service:retention");
    expect(event!.targetType).toBe("retention:usage");
  });

  it("refuses two policies for one data class", async () => {
    await expect(
      runRetentionJob({ companies: [], policies: [policy("usage", 30), policy("usage", 90)], targets: [], now }),
    ).rejects.toThrow(/duplicate|ambiguous/);
  });
});

describe("the policy store", () => {
  it("the memory store returns validated copies", async () => {
    const store = memoryRetentionPolicyStore([policy("usage", 365)]);
    const rows = await store.all();
    expect(rows[0]!.keepDays).toBe(365);
    rows[0]!.keepDays = 1;
    expect((await store.all())[0]!.keepDays).toBe(365);
  });
});
