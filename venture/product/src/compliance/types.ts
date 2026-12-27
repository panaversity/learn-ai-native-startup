// Step 33: the schemas the audit log, the access review and the retention job
// share. Everything here is a schema first, so the stores, the job and the tests
// agree on one shape and nothing unvalidated crosses a boundary.

import { z } from "zod";

/** What the log records: the actions the DSoR door's records don't already hold. */
export const auditActionSchema = z.enum(["sign_in", "role_change", "approval", "export", "deletion", "admin_action"]);
export type AuditAction = z.infer<typeof auditActionSchema>;

/**
 * One audit row, shaped like the `audit_log` table (migration 0008).
 * `actor` is a user id, or `service:<name>` for a scheduled job.
 * `doorEvidenceId` points at the DSoR record of an approval instead of copying it.
 */
export const auditRowSchema = z
  .object({
    id: z.string().min(1),
    companyId: z.string().min(1),
    actor: z.string().min(1),
    action: auditActionSchema,
    targetType: z.string().min(1).optional(),
    targetId: z.string().min(1).optional(),
    summary: z.string().min(1),
    doorEvidenceId: z.string().min(1).optional(),
    at: z.string(),
  })
  .strict();
export type AuditRow = z.infer<typeof auditRowSchema>;

/**
 * What a writer may record: no id, no company, no actor and no time of its
 * choosing. Strict, so a company id in the input is refused rather than ignored.
 */
export const auditInputSchema = auditRowSchema.omit({ id: true, companyId: true, actor: true, at: true }).strict();
export type AuditInput = z.infer<typeof auditInputSchema>;

/** One member of one company, as a review lists them (Better Auth's member row, by role). */
export const memberSchema = z.object({ userId: z.string().min(1), role: z.enum(["owner", "reviewer", "viewer"]) }).strict();
export type Member = z.infer<typeof memberSchema>;

export const accessReviewMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "A month is yyyy-mm.");

/** The monthly review the owner receives: who is in the company and in which role. */
export const accessReviewSchema = z
  .object({
    id: z.string().min(1),
    companyId: z.string().min(1),
    month: accessReviewMonthSchema,
    ownerUserId: z.string().min(1).nullable(),
    members: z.array(memberSchema),
    counts: z.object({ owner: z.number().int().min(0), reviewer: z.number().int().min(0), viewer: z.number().int().min(0) }).strict(),
    findings: z.array(z.string()),
    at: z.string(),
  })
  .strict();
export type AccessReview = z.infer<typeof accessReviewSchema>;

/** The data classes the retention policy covers. */
export const dataClassSchema = z.enum(["audit_log", "usage", "placeholder_mapping", "conversation"]);
export type DataClass = z.infer<typeof dataClassSchema>;

/** One expiring row in a product table (company_id, id, created_at), for the retention targets. */
export const retentionRecordSchema = z.object({ companyId: z.string().min(1), id: z.string().min(1), createdAt: z.string() }).strict();
export type RetentionRecord = z.infer<typeof retentionRecordSchema>;

/**
 * One row of the `retention_policies` table. `decidedBy` keeps a proposal apart
 * from the founder's decision: the scheduled job never deletes under a proposal.
 */
export const retentionPolicySchema = z
  .object({
    dataClass: dataClassSchema,
    keepDays: z.number().int().positive(),
    reason: z.string().min(1),
    decidedBy: z.enum(["founder", "proposal"]),
    updatedAt: z.string(),
  })
  .strict();
export type RetentionPolicy = z.infer<typeof retentionPolicySchema>;

/** What one scheduled retention run did, per company and data class. */
export const retentionRunSchema = z
  .object({
    id: z.string().min(1),
    at: z.string(),
    perCompany: z.array(
      z
        .object({
          companyId: z.string().min(1),
          dataClass: dataClassSchema,
          cutAt: z.string(),
          deleted: z.number().int().min(0),
          remaining: z.number().int().min(0),
          skipped: z.string().optional(),
        })
        .strict(),
    ),
  })
  .strict();
export type RetentionRun = z.infer<typeof retentionRunSchema>;
