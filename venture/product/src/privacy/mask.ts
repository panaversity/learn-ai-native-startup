// Step 31: masking, and masking with a restorable mapping.
// Masking is irreversible by design: the model sees a label, not the value.
// Mask-and-restore numbers each value and keeps the mapping in the company's
// database, so code - never the model - can put the real value back afterwards.

import { createHash } from "node:crypto";
import type { PlaceholderStore } from "./store.js";
import type { PrivacySpan } from "./types.js";

function label(field: PrivacySpan["label"]): string {
  return field.toUpperCase();
}

/** Replace each span with a fixed label such as [PRIVATE_PERSON]. */
export function mask(text: string, spans: PrivacySpan[]): string {
  let out = "";
  let cursor = 0;
  for (const span of spans) {
    if (span.start < cursor) continue; // overlapping spans were merged by mergeSpans
    out += text.slice(cursor, span.start) + `[${label(span.label)}]`;
    cursor = span.end;
  }
  return out + text.slice(cursor);
}

export type MaskedWithMapping = { text: string; mappingId: string; placeholders: number };

/**
 * Replace each span with a numbered placeholder and save value -> placeholder in
 * the company's store. The nonce (from the random mapping id) makes a placeholder
 * collision with the customer's own text practically impossible, so restore can
 * never confuse a placeholder the customer typed with one we made.
 */
export async function maskAndRestore(input: {
  text: string;
  spans: PrivacySpan[];
  store: PlaceholderStore;
  companyId: string;
  mappingId: string;
  now: Date;
}): Promise<MaskedWithMapping> {
  // Derived from the whole mapping id, so two ids that share a prefix never share a nonce.
  const nonce = createHash("sha256").update(input.mappingId).digest("hex").slice(0, 8);
  const counters = new Map<string, number>();
  const rows: Array<{ placeholder: string; value: string }> = [];
  let out = "";
  let cursor = 0;
  for (const span of input.spans) {
    if (span.start < cursor) continue;
    const n = (counters.get(span.label) ?? 0) + 1;
    counters.set(span.label, n);
    const placeholder = `[${label(span.label)}_${n}#${nonce}]`;
    rows.push({ placeholder, value: input.text.slice(span.start, span.end) });
    out += input.text.slice(cursor, span.start) + placeholder;
    cursor = span.end;
  }
  out += input.text.slice(cursor);
  for (const row of rows) {
    await input.store.save({
      companyId: input.companyId,
      mappingId: input.mappingId,
      placeholder: row.placeholder,
      value: row.value,
      createdAt: input.now.toISOString(),
    });
  }
  return { text: out, mappingId: input.mappingId, placeholders: rows.length };
}

/**
 * Put the real values back from the company's own store. Only placeholders this
 * mapping made are replaced; every value comes from the database, not the model.
 */
export async function restore(input: {
  text: string;
  store: PlaceholderStore;
  companyId: string;
  mappingId: string;
}): Promise<string> {
  const values = await input.store.values(input.companyId, input.mappingId);
  let out = input.text;
  for (const [placeholder, value] of Object.entries(values)) out = out.split(placeholder).join(value);
  return out;
}
