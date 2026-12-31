// Why: what each flow does with the personal data in a text. The rest of the code calls only this file.
// The table people read, and the founder decides: docs/personal-data-flows.md. A test compares the two.
import { database, type Query } from "../db.ts";
import { detect, FilterDown } from "./filter.ts";
import { namesOf } from "./names.ts";
import type { Span } from "./rules.ts";

export { FilterDown };

const REACHES_A_PERSON = ["private_person", "private_address", "private_email", "private_phone", "account_number", "secret"] as const;
type Flow = { action: "mask" | "mask and restore"; labels: readonly Span["label"][]; /** How sure the filter must be. Lower finds more, and marks more that isn't personal. */ threshold: number };
export const FLOWS = {
  // 0.05 everywhere, the founder, 2026-12-31: a name that gets through is a leak, and a shop's name hidden by mistake is only a nuisance.
  /** An owner's words and our tools' answers, on their way to the model. Dates and links stay: the work needs them. */
  converse: { action: "mask and restore", labels: REACHES_A_PERSON, threshold: 0.05 },
  /** What people tell us about the product, on its way to the model that sorts it. We ourselves read it with the names: feedback.ts */
  feedback: { action: "mask", labels: [...REACHES_A_PERSON, "private_url"], threshold: 0.05 },
  /** Documents and questions about them, on their way to be turned into numbers. The meaning doesn't need a name. */
  search: { action: "mask", labels: REACHES_A_PERSON, threshold: 0.05 },
  /** What happened in a job, kept to learn from. A lesson never needs a name, and it is kept long. */
  learn: { action: "mask", labels: [...REACHES_A_PERSON, "private_url"], threshold: 0.05 },
} as const satisfies Record<string, Flow>;

/** How long a placeholder can still be turned back after it was last used. The founder, 2026-12-31. */
export const KEEP_DAYS = 30;

const SHORT: Record<Span["label"], string> = { private_person: "PERSON", private_address: "ADDRESS", private_email: "EMAIL", private_phone: "PHONE", private_url: "LINK", private_date: "DATE", account_number: "ACCOUNT", secret: "SECRET" };
const PLACEHOLDER = /\[(?:PERSON|ADDRESS|EMAIL|PHONE|ACCOUNT|SECRET)_\d{1,4}\]/g;

function put(text: string, spans: Span[], instead: (value: string, s: Span) => string): string {
  let [out, at] = ["", 0];
  for (const s of spans) { out += text.slice(at, s.start) + instead(text.slice(s.start, s.end), s); at = s.end; }
  return out + text.slice(at);
}

/** For a flow that never needs the value again. */
export async function mask(env: Env, flow: "feedback" | "search" | "learn", companyId: string, text: string): Promise<string> {
  const { labels, threshold } = FLOWS[flow];
  return put(text, await detect(env, text, labels, threshold, await namesOf(env, companyId)), (_, s) => `[${s.label.toUpperCase()}]`);
}

/** Puts a numbered placeholder for each value: the same value in one conversation is always the same one. The values
 *  stay in our database, under this shop and this conversation. */
export async function hide(env: Env, companyId: string, conversationId: string, text: string): Promise<string> {
  const { labels, threshold } = FLOWS.converse;
  const spans = await detect(env, text, labels, threshold, await namesOf(env, companyId));
  if (!spans.length) return text;
  const values = [...new Map(spans.map((s) => [text.slice(s.start, s.end), SHORT[s.label]]))];
  const known = await database(env.DATABASE_URL).tx(companyId, async (q) => {
    await q("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${companyId}:${conversationId}`]); // two texts at once must not take one number
    for (const [value, short] of values) await q(
      `INSERT INTO placeholders (company_id, conversation_id, placeholder, value)
       SELECT $1, $2, '[' || $3 || '_' || (1 + COALESCE(max(substring(placeholder from '\\d+')::int), 0)) || ']', $4 FROM placeholders WHERE conversation_id = $2 AND starts_with(placeholder, '[' || $3 || '_')
       ON CONFLICT (company_id, conversation_id, value) DO UPDATE SET used_at = now()`, [companyId, conversationId, short, value]);
    return kept(q, conversationId);
  });
  const by = new Map(known.map((k) => [k.value, k.placeholder]));
  return put(text, spans, (value) => by.get(value)!);
}
const kept = (q: Query, conversationId: string) => q<{ placeholder: string; value: string }>("SELECT placeholder, value FROM placeholders WHERE conversation_id = $1", [conversationId]);

/** Puts the real values back, in everything that is text. For our code and for the member themselves, never for a model. */
export async function restore<T>(env: Env, companyId: string, conversationId: string, value: T): Promise<T> {
  if (!JSON.stringify(value)?.match(PLACEHOLDER)) return value;
  const by = new Map((await database(env.DATABASE_URL).tx(companyId, (q) => kept(q, conversationId))).map((k) => [k.placeholder, k.value]));
  const back = (v: unknown): unknown =>
    typeof v === "string" ? v.replace(PLACEHOLDER, (p) => by.get(p) ?? p)
    : Array.isArray(v) ? v.map(back)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)])) : v;
  return back(value) as T;
}

/** Every day, for each shop. */
export const forgetOld = (env: Env, companyId: string) => database(env.DATABASE_URL).tx(companyId, (q) =>
  q("DELETE FROM placeholders WHERE used_at < now() - make_interval(days => $1)", [KEEP_DAYS]));
