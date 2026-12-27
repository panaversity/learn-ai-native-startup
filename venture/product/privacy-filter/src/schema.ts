// The one request and answer shape of the filter service, validated with Zod
// on both sides: text in, labelled spans with positions and scores out.

import { z } from "zod";

export const LABELS = [
  "private_person",
  "private_address",
  "private_email",
  "private_phone",
  "private_url",
  "private_date",
  "account_number",
  "secret",
] as const;

export const labelSchema = z.enum(LABELS);
export type Label = z.infer<typeof labelSchema>;

export const detectRequestSchema = z
  .object({
    /** The text to check. Bounded so one request cannot exhaust the service. */
    text: z.string().min(1).max(200_000),
    /** The decoding setting chosen for a flow; the service maps it to a threshold. */
    operatingPoint: z.enum(["precise", "balanced", "broad"]).optional(),
  })
  .strict();
export type DetectRequest = z.infer<typeof detectRequestSchema>;

export const detectedSpanSchema = z
  .object({
    label: labelSchema,
    start: z.number().int().min(0),
    end: z.number().int().min(0),
    score: z.number().min(0).max(1),
  })
  .strict()
  .refine((span) => span.end > span.start, { message: "a span must end after it starts" });

export const detectResponseSchema = z
  .object({
    spans: z.array(detectedSpanSchema),
    model: z.string(),
  })
  .strict();
export type DetectResponse = z.infer<typeof detectResponseSchema>;

/** Spans must be inside the text they came from, in order, and not overlap. */
export function checkSpans(text: string, spans: Array<{ start: number; end: number }>): void {
  let last = 0;
  for (const span of spans) {
    if (span.start < last) throw new Error(`span at ${span.start} overlaps or is out of order`);
    if (span.end > text.length) throw new Error(`span at ${span.start}-${span.end} is past the text's end`);
    last = span.end;
  }
}

/** The thresholds behind each operating point (adjusted after the evaluation). */
export const OPERATING_POINTS: Record<"precise" | "balanced" | "broad", number> = {
  precise: 0.7,
  balanced: 0.5,
  broad: 0.3,
};
