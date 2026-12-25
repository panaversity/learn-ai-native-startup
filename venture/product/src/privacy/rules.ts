// Why: some personal data has a fixed shape, and a rule finds a shape every time. Names have none: the model finds those.
export type Span = { label: "private_person" | "private_address" | "private_email" | "private_phone" | "private_url" | "private_date" | "account_number" | "secret"; start: number; end: number; score: number };

// What looks like a number of a person and isn't: our own IDs, fingerprints, dates and amounts.
const OURS = /\b(?:[a-z]{2,8}-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|\b[0-9a-f]{64}\b|company_[\w-]+|(?<![\d-])\d{4}-\d{2}-\d{2}(?![\d-])|(?<!\d)\d{1,3}(?:[, ]\d{3})*\.\d{2}(?!\d)/gi;
const RULES: [Span["label"], RegExp][] = [
  ["private_email", /[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.\p{L}{2,}/gu],
  ["account_number", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g], // an IBAN
  ["private_phone", /(?<![\p{L}\d.+-])(?:\+|00)\p{Nd}(?:[\s().-]{0,2}\p{Nd}){7,14}(?![\p{Nd}-])/gu],
  ["private_phone", /\(\p{Nd}{2,5}\)[ -]?\p{Nd}{3,4}[ -]?\p{Nd}{3,4}(?!\p{Nd})/gu],
  // Eight digits or more, however they are grouped: an account, a card, or a phone number without its country.
  ["account_number", /(?<![\p{L}\p{Nd}.,#/-])\p{Nd}(?:[ -]?\p{Nd}){7,23}(?![\p{Nd}/-]|[.,]\p{Nd})/gu],
];

export function byRules(text: string): Span[] {
  // Blanked, and not cut out, so that every position stays right.
  const rest = text.replace(OURS, (m) => " ".repeat(m.length));
  return RULES.flatMap(([label, rule]) => [...rest.matchAll(rule)].map((m) => ({ label, start: m.index, end: m.index + m[0].length, score: 1 })));
}

const LETTER = /[\p{L}\p{M}\p{N}]/u;
/** The model sometimes marks half a word, or the end of an amount. A mark grows to whole words, and never takes our own dates, amounts and IDs. */
function tidy(text: string, marks: readonly Span[]): Span[] {
  const ours = [...text.matchAll(OURS)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  return marks.flatMap((m) => {
    let [start, end] = [m.start, m.end];
    while (start > 0 && LETTER.test(text[start]!) && LETTER.test(text[start - 1]!)) start -= 1;
    while (end < text.length && LETTER.test(text[end - 1]!) && LETTER.test(text[end]!)) end += 1;
    let parts = [{ start, end }];
    for (const o of ours) parts = parts.flatMap((p) => (o.end <= p.start || o.start >= p.end ? [p] : [{ start: p.start, end: o.start }, { start: o.end, end: p.end }]));
    return parts.filter((p) => LETTER.test(text.slice(p.start, p.end))).map((p) => {
      const words = text.slice(p.start, p.end);
      return { ...m, start: p.start + words.length - words.trimStart().length, end: p.end - (words.length - words.trimEnd().length) };
    });
  });
}

/** What the rules and the model found together, without overlaps and in order. */
export function combine(text: string, found: readonly Span[], labels: readonly Span["label"][]): Span[] {
  // The rules come first: they know a number's whole length, where the model may mark a part of it.
  const spans = [...byRules(text), ...tidy(text, found)].filter((s) => labels.includes(s.label)).map((s) => ({ ...s }));
  const taken: Span[] = [];
  for (const s of spans) if (!taken.some((t) => s.start < t.end && t.start < s.end)) taken.push(s);
    else for (const t of taken) if (s.start < t.end && t.start < s.end) { t.start = Math.min(t.start, s.start); t.end = Math.max(t.end, s.end); } // nothing found may stay outside
  const merged: Span[] = [];
  for (const s of taken.sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && s.start < last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  return merged;
}
