// Step 39: skills the connector serves.
// A skill is a versioned document: a name, a description (when to use it) and a
// body (the method). A version is a draft until a person approves it - the expert
// for the shared skill, the company's owner for a company's own. Drafts are never
// served. Every list or read depends on the caller, so its result is cached
// privately, by company and person, never in a shared bucket.

import { z } from "zod";

export const skillScopeSchema = z.enum(["shared", "company"]);
export type SkillScope = z.infer<typeof skillScopeSchema>;

export const skillStatusSchema = z.enum(["draft", "approved"]);
export type SkillStatus = z.infer<typeof skillStatusSchema>;

/** One version of one skill. */
export const skillVersionSchema = z
  .object({
    skillId: z.string().regex(/^[a-z][a-z0-9-]{1,60}$/),
    version: z.number().int().min(1),
    name: z.string().min(1).max(100),
    /** When to use it: the model reads this to decide to load the skill. */
    description: z.string().min(1).max(600),
    body: z.string().min(1).max(30_000),
    status: skillStatusSchema,
    approvedBy: z.string().min(1).optional(),
    approvedAt: z.string().optional(),
    createdAt: z.string(),
    /** The KSoR document and version a shared skill encodes, when it comes from one. */
    source: z.object({ ksorDocument: z.string(), ksorVersion: z.string() }).strict().optional(),
  })
  .strict();
export type SkillVersion = z.infer<typeof skillVersionSchema>;

/** What the model is allowed to see: an approved skill, without drafts. */
export const skillSummarySchema = z
  .object({
    skillId: z.string(),
    version: z.number().int().min(1),
    name: z.string(),
    description: z.string(),
    scope: skillScopeSchema,
  })
  .strict();
export type SkillSummary = z.infer<typeof skillSummarySchema>;

export const skillDetailSchema = skillSummarySchema
  .extend({
    body: z.string(),
    source: z.object({ ksorDocument: z.string(), ksorVersion: z.string() }).strict().optional(),
  })
  .strict();
export type SkillDetail = z.infer<typeof skillDetailSchema>;

/** A caller-specific answer: the `cache` marker tells every layer it is private. */
export const privateSkillsSchema = z.object({ skills: z.array(skillSummarySchema), cache: z.literal("private") }).strict();
export const privateSkillSchema = z.object({ skill: skillDetailSchema, cache: z.literal("private") }).strict();

/** Who may connect the connector for a company: its owner decides. */
export const connectionPolicySchema = z
  .object({
    companyId: z.string().min(1),
    allowedRoles: z.array(z.enum(["owner", "reviewer", "viewer"])).min(1),
    allowedUserIds: z.array(z.string()).default([]),
  })
  .strict();
export type ConnectionPolicy = z.infer<typeof connectionPolicySchema>;

/** A cache entry is always keyed by the caller: there is no shared bucket. */
export type PrivateCacheKey = { companyId: string; userId: string; skillId: string; version: number };

export function privateCacheKey(key: PrivateCacheKey): string {
  return `${key.companyId}:${key.userId}:${key.skillId}:${key.version}`;
}
