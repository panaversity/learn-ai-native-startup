// Step 48: the content approval gate - a draft stays a draft until the founder
// approves it, and nothing unapproved is published or sent.

import { describe, expect, it } from "vitest";
import {
  approveContent,
  contentQueueSummary,
  draftContent,
  publishContent,
  submitForApproval,
  type ContentItem,
} from "../../src/gtm/content.js";

const draft = draftContent({
  id: "c-1",
  segment: "independent-retailer",
  audience: "buyer",
  title: "Close the month without the shoebox",
  body: "Give us last month's bank statement and sales summary and we prepare the close for your review.",
  proofs: ["venture/docs/first-price.md"],
});

const approval = { role: "founder", approvedBy: "founder", approvedAt: "2026-12-24" };

describe("content pipeline approval gate", () => {
  it("starts as a draft with no approval, even when proofs are given", () => {
    expect(draft.status).toBe("draft");
    expect(draft.approval).toBeNull();
  });

  it("refuses an unknown segment, audience or blank fields", () => {
    expect(() => draftContent({ ...draft, segment: "hotels" })).toThrow(/Unknown segment/);
    expect(() => draftContent({ ...draft, audience: "press" })).toThrow(/Unknown audience/);
    expect(() => draftContent({ ...draft, title: "  " })).toThrow(/title and a body/);
    expect(() => draftContent({ ...draft, proofs: [""] })).toThrow(/proof entry cannot be blank/);
  });

  it("cannot approve a draft that was never submitted", () => {
    expect(() => approveContent([draft], "c-1", approval)).toThrow(/Only a pending draft/);
  });

  it("cannot approve from any role but the founder", () => {
    const submitted = submitForApproval([draft], "c-1");
    expect(() => approveContent(submitted, "c-1", { ...approval, role: "co-founder" })).toThrow(/Only the founder/);
  });

  it("cannot publish before founder approval", () => {
    expect(() => publishContent([draft], "c-1")).toThrow(/Only founder-approved/);
    const submitted = submitForApproval([draft], "c-1");
    expect(() => publishContent(submitted, "c-1")).toThrow(/Only founder-approved/);
  });

  it("publishes only after submit, founder approval and a real date", () => {
    let items: ContentItem[] = submitForApproval([draft], "c-1");
    expect(() => approveContent(items, "c-1", { ...approval, approvedAt: "yesterday" })).toThrow(/not a real date/);
    items = approveContent(items, "c-1", approval);
    expect(items[0]!.approval?.approvedBy).toBe("founder");
    expect(() => approveContent(items, "c-1", approval)).toThrow(/Only a pending draft/);
    items = publishContent(items, "c-1");
    expect(items[0]!.status).toBe("published");
    expect(() => submitForApproval(items, "c-1")).toThrow(/cannot be submitted again/);
  });

  it("summarises the queue per segment", () => {
    let items = submitForApproval([draft], "c-1");
    items = approveContent(items, "c-1", approval);
    const summary = contentQueueSummary(items);
    expect(summary.find((row) => row.segment === "independent-retailer")).toEqual({
      segment: "independent-retailer",
      draft: 0,
      pendingApproval: 0,
      approved: 1,
      published: 0,
    });
    expect(summary.find((row) => row.segment === "accounting-firm")?.draft).toBe(0);
  });
});
