// Step 26: structured feedback intake: company from the caller, four kinds, no
// personal details, and tenants separated.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { memoryFeedbackStore, recordFeedback, readOwnFeedback } from "../../src/feedback/feedback.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };
const now = () => new Date("2026-12-24T10:00:00Z");

const item = { kind: "bug" as const, jobId: "job-123", description: "The close showed last month's rent twice." };

describe("feedback intake", () => {
  it("records a valid item for the caller's company with a server-set id and time", async () => {
    const store = memoryFeedbackStore();
    const id = await recordFeedback(ownerA, item, store, now);
    const rows = await readOwnFeedback(ownerA, store);
    expect(rows).toEqual([{ id, companyId: "company-a", ...item, at: "2026-12-24T10:00:00.000Z" }]);
  });

  it("accepts all four kinds", async () => {
    const store = memoryFeedbackStore();
    for (const kind of ["bug", "request", "praise", "confusion"] as const) {
      await recordFeedback(ownerA, { ...item, kind }, store, now);
    }
    expect((await readOwnFeedback(ownerA, store)).map((row) => row.kind)).toEqual([
      "bug",
      "request",
      "praise",
      "confusion",
    ]);
  });

  it("refuses an unknown kind or an empty description", async () => {
    const store = memoryFeedbackStore();
    await expect(recordFeedback(ownerA, { ...item, kind: "complaint" as never }, store, now)).rejects.toThrow(/Feedback needs a kind/);
    await expect(recordFeedback(ownerA, { ...item, description: "" }, store, now)).rejects.toThrow(/Feedback needs a kind/);
    expect(await readOwnFeedback(ownerA, store)).toEqual([]);
  });

  it("refuses a description that looks like an email or phone number", async () => {
    const store = memoryFeedbackStore();
    await expect(
      recordFeedback(ownerA, { ...item, description: "Call me on +92 300 1234567 about the close." }, store, now),
    ).rejects.toThrow(/must not contain/);
    await expect(
      recordFeedback(ownerA, { ...item, description: "Reply to owner@example.com about it." }, store, now),
    ).rejects.toThrow(/must not contain/);
    expect(await readOwnFeedback(ownerA, store)).toEqual([]);
  });

  it("keeps one company's feedback out of another company's read", async () => {
    const store = memoryFeedbackStore();
    await recordFeedback(ownerA, item, store, now);
    await recordFeedback(ownerB, { ...item, description: "Different tenant." }, store, now);
    const rowsA = await readOwnFeedback(ownerA, store);
    const rowsB = await readOwnFeedback(ownerB, store);
    expect(rowsA).toHaveLength(1);
    expect(rowsB).toHaveLength(1);
    expect(rowsA[0]!.companyId).toBe("company-a");
    expect(rowsB[0]!.companyId).toBe("company-b");
  });
});
