// Step 26: structured feedback intake. Each item is recorded for the caller's
// own company with a kind (bug, request, praise, confusion), the job's
// correlation id and a short description. No name, email, phone or other
// personal detail is stored: the company always comes from the signed-in
// caller, never from the item, and a description that looks like an email or a
// phone number is refused rather than cleaned silently.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";

export const FEEDBACK_KINDS = ["bug", "request", "praise", "confusion"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const feedbackRowSchema = z
  .object({
    id: z.string().min(1),
    companyId: z.string().min(1),
    kind: z.enum(FEEDBACK_KINDS),
    /** The correlation id of the job the feedback is about (step 25). */
    jobId: z.string().min(1),
    description: z.string().min(1).max(500),
    at: z.string().min(1),
  })
  .strict();
export type FeedbackRow = z.infer<typeof feedbackRowSchema>;

/** What a caller may record: no company, no id, no time. */
export const feedbackInputSchema = feedbackRowSchema.omit({ id: true, companyId: true, at: true }).strict();
export type FeedbackInput = z.infer<typeof feedbackInputSchema>;

export interface FeedbackStore {
  append(row: FeedbackRow): Promise<void>;
  /** Forced row-level security in Neon; the in-memory store applies the same company filter. */
  forCompany(companyId: string): Promise<FeedbackRow[]>;
}

export function memoryFeedbackStore(): FeedbackStore {
  const rows: FeedbackRow[] = [];
  return {
    async append(row) {
      rows.push(feedbackRowSchema.parse(row));
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId);
    },
  };
}

const EMAIL_LIKE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_LIKE = /\+?\d[\d\s().-]{6,}\d/;

function looksPersonal(text: string): boolean {
  return EMAIL_LIKE.test(text) || PHONE_LIKE.test(text);
}

/**
 * Records one feedback item for the caller's company. Refuses an unknown kind,
 * an empty description, or a description that looks like it carries an email
 * address or phone number; nothing is trimmed into a guessing game.
 */
export async function recordFeedback(
  caller: Caller,
  input: FeedbackInput,
  store: FeedbackStore,
  now: () => Date,
): Promise<string> {
  const parsed = feedbackInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Refused("invalid-feedback", "Feedback needs a kind (bug, request, praise or confusion), the job's correlation id and a short description.");
  }
  if (looksPersonal(parsed.data.description) || looksPersonal(parsed.data.jobId)) {
    throw new Refused("personal-detail", "Feedback must not contain names, email addresses or phone numbers. Remove them and record the item again.");
  }
  const row: FeedbackRow = {
    id: `feedback-${randomUUID()}`,
    companyId: caller.companyId,
    ...parsed.data,
    at: now().toISOString(),
  };
  await store.append(row);
  return row.id;
}

/** Reads only the caller's own company's feedback items, newest last recorded. */
export function readOwnFeedback(caller: Caller, store: FeedbackStore): Promise<FeedbackRow[]> {
  return store.forCompany(caller.companyId);
}
