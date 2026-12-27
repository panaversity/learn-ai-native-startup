// Step 31: fixed-format rules, a second detector beside the model.
// A model misses what a pattern cannot: emails, phone numbers, account numbers,
// CNIC/IBAN formats and key-shaped secrets. The evaluation shows where rules help,
// and only those are kept in the module. Every rule is exact and cheap.

import type { PrivacySpan } from "./types.js";

type Rule = { label: PrivacySpan["label"]; pattern: RegExp };

// Global regexes are stateful with /g; each call resets lastIndex.
const RULES: Rule[] = [
  { label: "private_email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  // International and Pakistani mobile formats: a country code or trunk 0,
  // then groups of digits with spaces or dashes.
  { label: "private_phone", pattern: /(?:\+92|0092|0)[\s-]?\d{2,4}[\s-]?\d{6,7}\b/g },
  { label: "private_phone", pattern: /\b\+?\d{1,3}[\s-]\d{3}[\s-]\d{4}\b/g },
  // CNIC (national id) and IBAN (Pakistan: PK + 22 more), card-like groups.
  { label: "account_number", pattern: /\b\d{5}-\d{7}-\d\b/g },
  { label: "account_number", pattern: /\bPK\d{2}[A-Z]{4}\d{16}\b/g },
  { label: "account_number", pattern: /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g },
  { label: "account_number", pattern: /\b\d{4}-\d{7,8}-\d{1,2}\b/g },
  { label: "secret", pattern: /\bsk-[A-Za-z0-9_-]{10,}\b/g },
  { label: "secret", pattern: /\bBearer\s+[A-Za-z0-9._-]{10,}\b/g },
];

/** Spans a fixed-format rule finds. Exact patterns only; a name is the model's job. */
export function ruleSpans(text: string): PrivacySpan[] {
  const spans: PrivacySpan[] = [];
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    for (const match of text.matchAll(rule.pattern)) {
      if (match.index === undefined) continue;
      spans.push({ label: rule.label, start: match.index, end: match.index + match[0].length });
    }
  }
  return spans;
}
