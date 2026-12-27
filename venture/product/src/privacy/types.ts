// Step 31: personal data, the filter's answer shape and each flow's policy.
// Everything here is a schema first, so the filter service, the module and the
// tests share one definition and nothing unvalidated crosses a boundary.

import { z } from "zod";

/** The eight labels OpenAI Privacy Filter assigns (its model card fixes them). */
export const privacyLabelSchema = z.enum([
  "private_person",
  "private_address",
  "private_email",
  "private_phone",
  "private_url",
  "private_date",
  "account_number",
  "secret",
]);
export type PrivacyLabel = z.infer<typeof privacyLabelSchema>;

/** One labelled span of text, as character offsets into the original text. */
export const privacySpanSchema = z
  .object({
    label: privacyLabelSchema,
    start: z.number().int().min(0),
    end: z.number().int().min(0),
  })
  .strict()
  .refine((span) => span.end > span.start, { message: "a span must end after it starts" });
export type PrivacySpan = z.infer<typeof privacySpanSchema>;

/** What a flow does with what the filter finds. Chosen by the founder, per flow. */
export const flowActionSchema = z.enum(["pass", "mask", "mask-and-restore", "route", "refuse"]);
export type FlowAction = z.infer<typeof flowActionSchema>;

export const flowPolicySchema = z
  .object({
    /** The name used in personal-data-flows.md, e.g. "worker.categorize.model-request". */
    flow: z.string().min(1),
    action: flowActionSchema,
    /** Labels this flow acts on; empty means every label the filter returns. */
    labels: z.array(privacyLabelSchema).default([]),
    /** The decoding setting the filter runs at for this flow (chosen from the eval). */
    operatingPoint: z.string().min(1).optional(),
    /** For route: the data class of the destination the text may go to (step 29). */
    routeTo: z.enum(["public", "customer-financial", "personal"]).optional(),
  })
  .strict();
export type FlowPolicy = z.infer<typeof flowPolicySchema>;

/**
 * The one thing the module needs from a detector: the text in, spans out. The real
 * implementation is a call to the Privacy Filter container; the test one is a fake.
 * A detector that cannot answer must throw, never return an empty list silently.
 */
export interface PrivacyFilter {
  detect(text: string, options?: { operatingPoint?: string }): Promise<PrivacySpan[]>;
}

/** One row of the placeholder mapping: itself personal data, kept in the company's tenant. */
export const placeholderRowSchema = z
  .object({
    companyId: z.string().min(1),
    mappingId: z.string().min(1),
    placeholder: z.string().min(1),
    value: z.string().min(1),
    createdAt: z.string(),
  })
  .strict();
export type PlaceholderRow = z.infer<typeof placeholderRowSchema>;
