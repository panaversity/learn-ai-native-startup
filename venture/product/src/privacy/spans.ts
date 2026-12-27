// Step 31: merging what two detectors found.
// The model and the rules can overlap (a phone number inside an account number,
// a name inside an email). Overlapping spans are merged into their union so a
// placeholder never cuts a value in half and leaves the rest leaking.

import { privacySpanSchema, type PrivacySpan } from "./types.js";

/** Sort, drop empty spans and merge every overlapping or touching span. */
export function mergeSpans(spans: PrivacySpan[]): PrivacySpan[] {
  const valid = spans.map((span) => privacySpanSchema.parse(span)).sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: PrivacySpan[] = [];
  for (const span of valid) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) {
      // Keep the first (outer) label; extend to cover both.
      if (span.end > last.end) merged[merged.length - 1] = { label: last.label, start: last.start, end: span.end };
      continue;
    }
    merged.push({ ...span });
  }
  return merged;
}

/** Keep only the labels a flow acts on; an empty list means every label. */
export function onlyLabels(spans: PrivacySpan[], labels: ReadonlyArray<PrivacySpan["label"]>): PrivacySpan[] {
  if (labels.length === 0) return spans;
  return spans.filter((span) => labels.includes(span.label));
}
