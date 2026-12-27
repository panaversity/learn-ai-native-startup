// Step 43: the learning records.
// One experience record per finished assignment: what happened, what a person
// accepted, corrected or rejected and why, where it came from, and which
// company it belongs to. One memory record per lesson: its text, its evidence,
// who may see it, and its status. A lesson is a candidate until the gate and a
// person decide; nothing here lets a model approve its own lesson.
//
// Every record carries its company. A schema without one is a bug: the company
// is never taken from a document, a prompt or the model.

import { z } from "zod";
import { flowActionSchema } from "../privacy/types.js";

/** Timestamps stay ISO-8601 strings, as in the rest of the product. */
const timestampSchema = z.string().min(1);

export const companyIdSchema = z.string().min(1);

/**
 * Where a record came from, so a lesson can be checked and removed. The id
 * names a row in one of the product's own records, never a model's claim.
 */
export const provenanceRefSchema = z
  .object({
    kind: z.enum(["experience", "document", "conversation", "dsor-intent", "correction"]),
    id: z.string().min(1),
    note: z.string().min(1).max(500).optional(),
  })
  .strict();
export type ProvenanceRef = z.infer<typeof provenanceRefSchema>;

export const costSchema = z
  .object({
    amountMinor: z.number().int().min(0),
    currency: z.string().length(3),
  })
  .strict();
export type Cost = z.infer<typeof costSchema>;

/** What a person changed about the worker's answer, and why. */
export const correctionSchema = z
  .object({
    whatChanged: z.string().min(1).max(4000),
    why: z.string().min(1).max(4000),
    /** A person's id or role from the tenant records; never their personal details. */
    correctedBy: z.string().min(1).optional(),
    correctedAt: timestampSchema,
  })
  .strict();
export type Correction = z.infer<typeof correctionSchema>;

/**
 * One finished assignment. The store keeps at most one row per assignment, so
 * a retried write can never double-count the same work.
 */
export const experienceRecordSchema = z
  .object({
    id: z.string().min(1),
    companyId: companyIdSchema,
    assignmentId: z.string().min(1),
    finishedAt: timestampSchema,
    whatHappened: z.string().min(1).max(4000),
    workerOutput: z.string().min(1).max(20_000),
    outcome: z.enum(["accepted", "corrected", "rejected"]),
    correction: correctionSchema.optional(),
    cost: costSchema.optional(),
    correlationId: z.string().min(1),
    provenance: z.array(provenanceRefSchema).min(1),
    /**
     * The step 31 flow this text passed through before it was stored, and what
     * that flow does. TO CONFIRM (founder): personal-data-flows.md sets the
     * action for experience and memory.
     */
    privacy: z.object({ flow: z.string().min(1), action: flowActionSchema }).strict().optional(),
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.outcome === "corrected" && !record.correction) {
      ctx.addIssue({ code: "custom", path: ["correction"], message: "a corrected assignment records what changed and why" });
    }
    if (record.outcome === "accepted" && record.correction) {
      ctx.addIssue({ code: "custom", path: ["correction"], message: "an accepted assignment has no correction; a change is a correction" });
    }
  });
export type ExperienceRecord = z.infer<typeof experienceRecordSchema>;

export const memoryScopeSchema = z.enum(["company", "shared"]);
export type MemoryScope = z.infer<typeof memoryScopeSchema>;

export const memoryStatusSchema = z.enum(["candidate", "approved", "rejected"]);
export type MemoryStatus = z.infer<typeof memoryStatusSchema>;

/**
 * One lesson. `companyId` is the company it came from and stays with it even
 * when a person later approves it as shared, so its provenance never vanishes.
 */
export const memoryRecordSchema = z
  .object({
    id: z.string().min(1),
    companyId: companyIdSchema,
    scope: memoryScopeSchema,
    status: memoryStatusSchema,
    lesson: z.string().min(5).max(2000),
    evidence: z.array(provenanceRefSchema).min(1),
    /** The model that proposed it; the gate's judge must be a different one. */
    authorModelId: z.string().min(1),
    version: z.number().int().min(1),
    /** Filled when the memory is published to pgvector; absent in the keyless code. */
    embedding: z.array(z.number().finite()).optional(),
    createdAt: timestampSchema,
    decidedAt: timestampSchema.optional(),
    decidedBy: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.scope === "shared" && record.status !== "approved") {
      ctx.addIssue({ code: "custom", path: ["scope"], message: "only an approved lesson can be shared across companies" });
    }
    if (record.status === "candidate") {
      if (record.scope !== "company") {
        ctx.addIssue({ code: "custom", path: ["scope"], message: "a candidate belongs to its company only" });
      }
      if (record.decidedAt || record.decidedBy) {
        ctx.addIssue({ code: "custom", path: ["status"], message: "a candidate has no decision yet" });
      }
    } else if (!record.decidedAt || !record.decidedBy) {
      ctx.addIssue({ code: "custom", path: ["decidedBy"], message: "an approved or rejected lesson names who decided and when" });
    }
  });
export type MemoryRecord = z.infer<typeof memoryRecordSchema>;

/**
 * What a company may see: its own records, and a lesson that was explicitly
 * approved as shared. Nothing else crosses a company wall, in any status.
 */
export function isVisibleTo(record: MemoryRecord, companyId: string): boolean {
  if (record.companyId === companyId) return true;
  return record.scope === "shared" && record.status === "approved";
}
