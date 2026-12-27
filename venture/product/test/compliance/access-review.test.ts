// Step 33: the monthly access review's tests - one company's members only, the
// owner receives it, nothing is sent when the company has no owner, and the send
// is recorded as an administrator action in the audit log.
// No model, no network, made-up people.

import { describe, expect, it } from "vitest";
import { buildAccessReview, memoryAccessReviewSender, memoryMemberDirectory, sendMonthlyAccessReview } from "../../src/compliance/index.js";
import { memoryAuditStore } from "../../src/compliance/index.js";

const now = () => new Date("2026-12-21T10:00:00Z");

const members = [
  { userId: "owner-a", companyId: "company-a", role: "owner" as const },
  { userId: "reviewer-a", companyId: "company-a", role: "reviewer" as const },
  { userId: "viewer-a", companyId: "company-a", role: "viewer" as const },
  { userId: "owner-b", companyId: "company-b", role: "owner" as const },
  { userId: "viewer-b", companyId: "company-b", role: "viewer" as const },
];

describe("one company at a time", () => {
  it("the review contains only that company's members", async () => {
    const directory = memoryMemberDirectory(members);
    const review = buildAccessReview("company-a", "2026-12", await directory.list("company-a"), now);
    expect(review.members.map((member) => member.userId).sort()).toEqual(["owner-a", "reviewer-a", "viewer-a"]);
    expect(review.members.some((member) => member.userId.endsWith("-b"))).toBe(false);
  });

  it("the counts are computed from the members, and the owner is named", async () => {
    const review = buildAccessReview("company-a", "2026-12", await memoryMemberDirectory(members).list("company-a"), now);
    expect(review.counts).toEqual({ owner: 1, reviewer: 1, viewer: 1 });
    expect(review.ownerUserId).toBe("owner-a");
    expect(review.findings).toEqual([]);
  });

  it("a company with no owner is flagged, not quietly reviewed", async () => {
    const review = buildAccessReview("company-a", "2026-12", [{ userId: "viewer-a", role: "viewer" }], now);
    expect(review.ownerUserId).toBeNull();
    expect(review.findings.join(" ")).toContain("No owner");
  });

  it("a malformed month is refused", () => {
    expect(() => buildAccessReview("company-a", "2026-13", [], now)).toThrow();
    expect(() => buildAccessReview("company-a", "December", [], now)).toThrow();
  });
});

describe("sending", () => {
  it("sends to the owner and records the administrator action", async () => {
    const sender = memoryAccessReviewSender();
    const audit = memoryAuditStore();
    const outcome = await sendMonthlyAccessReview("company-a", "2026-12", {
      directory: memoryMemberDirectory(members),
      sender,
      audit,
      now,
    });
    expect(outcome.status).toBe("sent");
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]!.review.companyId).toBe("company-a");
    expect(sender.sent[0]!.to).toBe("owner-a"); // the owner, never a viewer or reviewer
    expect(sender.sent[0]!.review.ownerUserId).toBe("owner-a");
    const [event] = await audit.forCompany("company-a", "owner-a");
    expect(event!.action).toBe("admin_action");
    expect(event!.actor).toBe("service:access-review");
    expect(event!.targetType).toBe("access_review");
  });

  it("never sends a company's review without an owner", async () => {
    const sender = memoryAccessReviewSender();
    const outcome = await sendMonthlyAccessReview("company-a", "2026-12", {
      directory: memoryMemberDirectory([{ userId: "viewer-a", companyId: "company-a", role: "viewer" }]),
      sender,
      audit: memoryAuditStore(),
      now,
    });
    expect(outcome.status).toBe("not-sent");
    if (outcome.status === "not-sent") expect(outcome.reason).toBe("no-owner");
    expect(sender.sent).toEqual([]);
  });

  it("a company's review never carries another company's people into the send", async () => {
    const sender = memoryAccessReviewSender();
    await sendMonthlyAccessReview("company-b", "2026-12", { directory: memoryMemberDirectory(members), sender, audit: memoryAuditStore(), now });
    expect(sender.sent[0]!.review.members.map((member) => member.userId).sort()).toEqual(["owner-b", "viewer-b"]);
    expect(sender.sent[0]!.to).toBe("owner-b");
  });
});
