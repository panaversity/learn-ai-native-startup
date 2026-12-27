// Step 42: the Monday brief runner. What must hold: every company is read under
// its own caller for both weeks, one brief goes out by email, the text names no
// company, an empty directory never looks like a quiet week, and one failed read
// sends nothing rather than a partial brief.

import { describe, expect, it } from "vitest";
import type { Money } from "../../src/core/money.js";
import { contributionOf } from "../../src/reports/contribution.js";
import { briefWindows, runWeeklyBrief, shiftDate, type BriefSender } from "../../src/operations/brief-runner.js";
import type { ContributionSnapshot, FunnelCounts } from "../../src/operations/weekly-brief.js";
import type { UsageRow } from "../../src/usage/usage.js";

let counter = 0;
function usage(companyId: string, overrides: Partial<UsageRow> = {}): UsageRow {
  counter += 1;
  return {
    id: `u-${counter}`,
    companyId,
    jobId: `job-${counter}`,
    kind: "close",
    model: "test-model",
    tokensIn: 100,
    tokensOut: 50,
    costMicroUsd: 1000,
    reviewMinutes: 1,
    outcome: "accepted",
    at: "2026-12-15T09:00:00Z",
    ...overrides,
  };
}

const noFunnel: FunnelCounts = { firstContact: 0, reply: 0, call: 0, pilot: 0, paying: 0 };

function snapshot(): ContributionSnapshot {
  const revenue: Money[] = [];
  return { month: "2026-12", revenue, contributionI: contributionOf(revenue, 0n), contributionII: contributionOf(revenue, 0n) };
}

function captureSender() {
  const messages: Array<{ to: string; subject: string; text: string }> = [];
  const sender: BriefSender = {
    async send(message) {
      messages.push(message);
    },
  };
  return { sender, messages };
}

const monday = "2026-12-21";

function deps(overrides: Partial<Parameters<typeof runWeeklyBrief>[0]> = {}) {
  const reads: Array<{ companyId: string; from: string; to: string }> = [];
  const { sender, messages } = captureSender();
  const base = {
    weekOf: monday,
    now: () => new Date("2026-12-21T08:00:00Z"),
    companies: async () => ["company-a", "company-b"],
    usageFor: async (companyId: string, from: string, to: string) => {
      reads.push({ companyId, from, to });
      return [usage(companyId)];
    },
    contribution: async () => snapshot(),
    funnel: async () => noFunnel,
    sender,
    to: "founders@example.com",
  };
  return { deps: { ...base, ...overrides }, reads, messages };
}

describe("the Monday brief runner", () => {
  it("computes the two windows from the Monday", () => {
    expect(briefWindows(monday)).toEqual({
      week: { from: "2026-12-21", to: "2026-12-27" },
      previous: { from: "2026-12-14", to: "2026-12-20" },
    });
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(() => shiftDate("2026-13-01", 0)).toThrow(/Not a date/);
  });

  it("reads every company under its own caller for both weeks and sends one email", async () => {
    const { deps: d, reads, messages } = deps();
    const result = await runWeeklyBrief(d);

    expect(reads).toEqual([
      { companyId: "company-a", from: "2026-12-21", to: "2026-12-27" },
      { companyId: "company-a", from: "2026-12-14", to: "2026-12-20" },
      { companyId: "company-b", from: "2026-12-21", to: "2026-12-27" },
      { companyId: "company-b", from: "2026-12-14", to: "2026-12-20" },
    ]);
    expect(messages).toHaveLength(1);
    expect(messages[0]!.to).toBe("founders@example.com");
    expect(messages[0]!.subject).toBe("Weekly brief - week of 2026-12-21");
    expect(messages[0]!.text).toContain("Weekly brief");
    // One brief for the business: no company id (or name) in the text.
    expect(messages[0]!.text).not.toContain("company-a");
    expect(messages[0]!.text).not.toContain("company-b");
    expect(result).toMatchObject({ sent: true, companies: 2 });
  });

  it("refuses to send when the company directory is empty (never a false quiet week)", async () => {
    const { deps: d, messages } = deps({ companies: async () => [] });
    await expect(runWeeklyBrief(d)).rejects.toThrow(/No companies to read/);
    expect(messages).toHaveLength(0);
  });

  it("sends nothing when one company's read fails, and names the company in the error", async () => {
    const { deps: d, messages } = deps({
      usageFor: async (companyId) => {
        if (companyId === "company-b") throw new Error("connection reset");
        return [usage(companyId)];
      },
    });
    await expect(runWeeklyBrief(d)).rejects.toThrow(/company-b.*no brief was sent.*connection reset/s);
    expect(messages).toHaveLength(0);
  });

  it("does not claim the email was sent when the sender fails", async () => {
    const { deps: d } = deps({
      sender: {
        async send() {
          throw new Error("mail provider down");
        },
      },
    });
    await expect(runWeeklyBrief(d)).rejects.toThrow(/mail provider down/);
  });

  it("includes last Monday's contribution and funnel only when the ports return them", async () => {
    let previousContributionCalls = 0;
    let previousFunnelCalls = 0;
    const { deps: d } = deps({
      previousContribution: async () => {
        previousContributionCalls += 1;
        return snapshot();
      },
      previousFunnel: async () => {
        previousFunnelCalls += 1;
        return noFunnel;
      },
    });
    const result = await runWeeklyBrief(d);
    expect(result.sent).toBe(true);
    expect(previousContributionCalls).toBe(1);
    expect(previousFunnelCalls).toBe(1);
  });
});
