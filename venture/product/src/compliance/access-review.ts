// Step 33: the monthly access review. Once a month each company's owner receives
// the list of who is in the company and in which role, to confirm or remove.
// It reads one company's members through the tenant wall and never names another
// company's people. Delivery is a port: the real sender (email/WhatsApp) is deploy
// work, the memory sender records what would be sent.

import { randomUUID } from "node:crypto";
import type { Membership } from "../tenant/memberships.js";
import { accessReviewMonthSchema, accessReviewSchema, memberSchema, type AccessReview, type Member } from "./types.js";
import { recordServiceAuditEvent, type AuditStore } from "./audit.js";

export interface MemberDirectory {
  /** Every member of one company, read through that company's tenant context. */
  list(companyId: string): Promise<Member[]>;
}

/** The in-memory stand-in with the same filter as the Neon query (company_id under forced RLS). */
export function memoryMemberDirectory(rows: Membership[]): MemberDirectory {
  return {
    async list(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => memberSchema.parse({ userId: row.userId, role: row.role }));
    },
  };
}

export interface AccessReviewSender {
  /** Delivers to one recipient: the job always passes the company's owner. */
  send(to: string, review: AccessReview): Promise<{ deliveryId: string }>;
}

/** Records what would be delivered; the real sender is deploy work (see the port). */
export function memoryAccessReviewSender(): AccessReviewSender & { sent: Array<{ to: string; review: AccessReview }> } {
  const sent: Array<{ to: string; review: AccessReview }> = [];
  return {
    sent,
    async send(to, review) {
      const parsed = accessReviewSchema.parse(review);
      sent.push({ to, review: parsed });
      return { deliveryId: `delivery-${sent.length}` };
    },
  };
}

/**
 * Builds one company's review from its members alone. Every member is validated,
 * the counts are computed here, and the findings say what an owner should act on.
 */
export function buildAccessReview(companyId: string, month: string, members: Member[], now: () => Date): AccessReview {
  const parsedMonth = accessReviewMonthSchema.parse(month);
  const people = members.map((member) => memberSchema.parse(member));
  const owners = people.filter((member) => member.role === "owner");
  const findings: string[] = [];
  if (people.length === 0) findings.push("No members: nobody can use this company.");
  if (owners.length === 0) findings.push("No owner: nobody can read the audit log or receive this review.");
  if (owners.length > 1) findings.push("More than one owner: confirm each one still needs the role.");
  return accessReviewSchema.parse({
    id: `review-${randomUUID()}`,
    companyId,
    month: parsedMonth,
    ownerUserId: owners[0]?.userId ?? null,
    members: people,
    counts: {
      owner: owners.length,
      reviewer: people.filter((member) => member.role === "reviewer").length,
      viewer: people.filter((member) => member.role === "viewer").length,
    },
    findings,
    at: now().toISOString(),
  });
}

/**
 * The monthly job for one company: build the review, send it to the owner (never
 * to anyone else), and record it as an administrator action in the audit log.
 * Nothing is sent when there is no owner or no member, so a broken company shows
 * up as not-sent with the review's findings to act on.
 */
export async function sendMonthlyAccessReview(
  companyId: string,
  month: string,
  deps: { directory: MemberDirectory; sender: AccessReviewSender; audit: AuditStore; now: () => Date; service?: string },
): Promise<{ status: "sent"; review: AccessReview; deliveryId: string } | { status: "not-sent"; reason: "no-owner" | "no-members"; review: AccessReview }> {
  const review = buildAccessReview(companyId, month, await deps.directory.list(companyId), deps.now);
  if (review.members.length === 0) return { status: "not-sent", reason: "no-members", review };
  if (!review.ownerUserId) return { status: "not-sent", reason: "no-owner", review };
  const { deliveryId } = await deps.sender.send(review.ownerUserId, review);
  await recordServiceAuditEvent(
    companyId,
    deps.service ?? "access-review",
    {
      action: "admin_action",
      targetType: "access_review",
      targetId: review.id,
      summary: `Monthly access review for ${review.month}: ${review.members.length} members (${review.counts.owner} owner, ${review.counts.reviewer} reviewer, ${review.counts.viewer} viewer), sent to the owner.`,
    },
    deps.audit,
    deps.now,
  );
  return { status: "sent", review, deliveryId };
}
