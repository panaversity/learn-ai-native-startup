// Step 31: the filter as the product sees it - an HTTP call to the Container
// (or, on the free plan, to the same service running on the founder's computer).
// A non-answer throws: the caller fails closed, it never treats an error as
// "nothing personal found". The answer is re-validated here, against our text.

import { z } from "zod";
import { privacyLabelSchema, type PrivacyFilter, type PrivacySpan } from "../types.js";

const answerSchema = z
  .object({
    spans: z.array(
      z
        .object({
          label: privacyLabelSchema,
          start: z.number().int().min(0),
          end: z.number().int().min(0),
          score: z.number().min(0).max(1),
        })
        .strict()
        .refine((span) => span.end > span.start, { message: "a span must end after it starts" }),
    ),
    model: z.string(),
  })
  .strict();

export type ContainerFilterOptions = {
  url: string;
  token?: string;
  timeoutMs?: number;
};

export function containerFilter(options: ContainerFilterOptions): PrivacyFilter {
  return {
    async detect(text, detectOptions): Promise<PrivacySpan[]> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
      try {
        const response = await fetch(`${options.url.replace(/\/$/, "")}/detect`, {
          method: "POST",
          headers: { "content-type": "application/json", ...(options.token ? { authorization: `Bearer ${options.token}` } : {}) },
          body: JSON.stringify({ text, ...(detectOptions?.operatingPoint ? { operatingPoint: detectOptions.operatingPoint } : {}) }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`the privacy filter answered ${response.status}`);
        const answer = answerSchema.parse(await response.json());
        let last = 0;
        for (const span of answer.spans) {
          if (span.start < last || span.end > text.length) throw new Error("the privacy filter returned spans that do not fit the text");
          last = span.end;
        }
        return answer.spans.map(({ label, start, end }) => ({ label, start, end }));
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
