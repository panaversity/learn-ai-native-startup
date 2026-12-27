// Step 48: the content pipeline's approval gate. A draft is written by the AI
// (or a person) for one segment and one audience, from proved results only; it
// stays a draft until a named approver - the founder - approves it, and nothing
// can be marked published or sent before that. No draft is ever auto-approved.
//
// This module is the rule, not the drafting: the weekly drafting call needs a
// live model key and the founder's brand-voice skill, so it is not run here.

import { PipelineError, SEGMENTS, type Segment } from "./pipeline.js";

export const AUDIENCES = ["buyer", "user", "partner", "investor"] as const;
export type Audience = (typeof AUDIENCES)[number];

export const CONTENT_STATUSES = ["draft", "pending-approval", "approved", "published"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type Approval = {
  /** The approver's role; only the founder may approve outbound content. */
  role: "founder";
  /** Who approved, as the founder records it; never a prospect or customer. */
  approvedBy: string;
  /** ISO date of the approval. */
  approvedAt: string;
};

export type ContentItem = {
  id: string;
  segment: Segment;
  audience: Audience;
  title: string;
  body: string;
  /** Every factual claim in the body, each pointing at its proof; empty means no claim. */
  proofs: readonly string[];
  status: ContentStatus;
  approval: Approval | null;
};

function isRealDate(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(text) && !Number.isNaN(Date.parse(text));
}

/** Creates a new content draft. Refuses an unknown segment or audience, or a blank field. */
export function draftContent(candidate: {
  id: string;
  segment: string;
  audience: string;
  title: string;
  body: string;
  proofs?: readonly string[];
}): ContentItem {
  if (!candidate.id.trim()) throw new PipelineError("A content draft needs an id.");
  if (!(SEGMENTS as readonly string[]).includes(candidate.segment)) {
    throw new PipelineError(
      `Unknown segment "${candidate.segment}". The defined segments are ${SEGMENTS.join(", ")}.`,
    );
  }
  if (!(AUDIENCES as readonly string[]).includes(candidate.audience)) {
    throw new PipelineError(`Unknown audience "${candidate.audience}". The audiences are ${AUDIENCES.join(", ")}.`);
  }
  if (!candidate.title.trim() || !candidate.body.trim()) {
    throw new PipelineError("A content draft needs a title and a body.");
  }
  const proofs = (candidate.proofs ?? []).map((proof) => proof.trim());
  if (proofs.some((proof) => proof.length === 0)) {
    throw new PipelineError("A proof entry cannot be blank. Remove it, or give the source it points to.");
  }
  return {
    id: candidate.id,
    segment: candidate.segment as Segment,
    audience: candidate.audience as Audience,
    title: candidate.title,
    body: candidate.body,
    proofs,
    status: "draft",
    approval: null,
  };
}

function replace(items: readonly ContentItem[], id: string, change: (item: ContentItem) => ContentItem): ContentItem[] {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) throw new PipelineError(`No content draft with id "${id}".`);
  const next = [...items];
  next[index] = change(items[index]!);
  return next;
}

/** Sends a draft to the founder's review queue. Only a draft can be submitted. */
export function submitForApproval(items: readonly ContentItem[], id: string): ContentItem[] {
  return replace(items, id, (item) => {
    if (item.status !== "draft") {
      throw new PipelineError(`Content "${id}" is "${item.status}", not a draft; it cannot be submitted again.`);
    }
    return { ...item, status: "pending-approval" };
  });
}

/**
 * Approves one pending draft. The approver must be the founder and the date must
 * be real. A draft that was never submitted, or one already approved, is refused.
 */
export function approveContent(
  items: readonly ContentItem[],
  id: string,
  approval: { role: string; approvedBy: string; approvedAt: string },
): ContentItem[] {
  if (approval.role !== "founder") {
    throw new PipelineError(`Only the founder may approve outbound content; got role "${approval.role}".`);
  }
  if (!approval.approvedBy.trim()) throw new PipelineError("An approval must say who approved it.");
  if (!isRealDate(approval.approvedAt)) {
    throw new PipelineError(`approvedAt is not a real date: "${approval.approvedAt}". Use YYYY-MM-DD.`);
  }
  return replace(items, id, (item) => {
    if (item.status !== "pending-approval") {
      throw new PipelineError(
        `Content "${id}" is "${item.status}". Only a pending draft can be approved, so nothing is approved without review.`,
      );
    }
    return {
      ...item,
      status: "approved",
      approval: { role: "founder", approvedBy: approval.approvedBy, approvedAt: approval.approvedAt },
    };
  });
}

/** Marks one approved item published. An unapproved item is never published. */
export function publishContent(items: readonly ContentItem[], id: string): ContentItem[] {
  return replace(items, id, (item) => {
    if (item.status !== "approved" || item.approval === null) {
      throw new PipelineError(
        `Content "${id}" is "${item.status}". Only founder-approved content can be published or sent.`,
      );
    }
    return { ...item, status: "published" };
  });
}

/** Counts of items per status and segment, for the weekly pipeline report. */
export function contentQueueSummary(items: readonly ContentItem[]): Array<{
  segment: Segment;
  draft: number;
  pendingApproval: number;
  approved: number;
  published: number;
}> {
  return SEGMENTS.map((segment) => {
    const selected = items.filter((item) => item.segment === segment);
    return {
      segment,
      draft: selected.filter((item) => item.status === "draft").length,
      pendingApproval: selected.filter((item) => item.status === "pending-approval").length,
      approved: selected.filter((item) => item.status === "approved").length,
      published: selected.filter((item) => item.status === "published").length,
    };
  });
}
