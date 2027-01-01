// Why: finds the passages that may answer a question, in this shop's own documents and in the rules our expert
// approved. It looks by meaning and by words. When nothing is close enough it says so: a wrong citation is worse than none.
import { database } from "../db.ts";
import { logFailure } from "../log.ts";
import { mask } from "../privacy/privacy.ts";
import { seam, vector } from "./embed.ts";

/** How close in meaning a passage must be. From the question set in evals/retrieval, and to be measured again on Workers AI. */
export const CLOSE_ENOUGH = 0.5;
/** Without the embedder: the share of the question's words a passage must have. */
const WORDS_ENOUGH = 0.6;
const MOST = 3;

export type Found = { source: "your document" | "our accountant's rule"; document: string; version: string | null; lines: string; heading: string; quote: string; closeness: number | null };
type Row = { document: string; version: string | null; line_from: number; line_to: number; heading: string; body: string; close: number | null; hits: number; codes: number };

const COMMON = new Set("a an and are as at be by can could did do does for from had has have how i if in is it its may me my of on or our should so that the their them then there they this to was we were what when where which who why will with would you your much many".split(" "));
export const wordsOf = (question: string) => [...new Set(question.toLowerCase().match(/[\p{L}\p{N}]+(?:[-/][\p{L}\p{N}]+)*/gu) ?? [])].filter((w) => !COMMON.has(w)).slice(0, 30);
/** A code such as SUP-4471 has no meaning to stand near, so it must be found as it is written. */
const isCode = (w: string) => /\p{N}/u.test(w) && /\p{L}/u.test(w) && w.length >= 4;

/** `by` tells the caller what was possible: without meaning, a passage in other words can be missed. */
export async function search(env: Env, companyId: string, question: string): Promise<{ found: Found[]; by: "meaning and words" | "words only" }> {
  let near: string | null = null;
  try {
    const [v] = (await seam.embed(env, [await mask(env, "search", companyId, question)])) ?? [];
    near = v ? vector(v) : null;
  } catch (error) { // the filter or the embedder is down. Words are searched in our own database, and leave nobody
    logFailure("a question was searched by words only", error);
  }
  const words = wordsOf(question);
  const codes = words.filter(isCode);
  const from = (table: string, document: string, version: string) => `
    SELECT * FROM (SELECT ${document} AS document, ${version} AS version, p.line_from, p.line_to, p.heading, p.body, ${near ? "1 - (p.embedding <=> $3::vector)" : "NULL::float"} AS close,
      (SELECT count(*)::int FROM unnest($1::text[]) w WHERE p.words @@ phraseto_tsquery('simple', w)) AS hits,
      (SELECT count(*)::int FROM unnest($2::text[]) w WHERE strpos(lower(p.heading || ' ' || p.body), w) > 0) AS codes FROM ${table}) all_of_them
    WHERE codes > 0 OR ${near ? `close >= ${CLOSE_ENOUGH}` : `(hits >= 2 AND hits >= ${WORDS_ENOUGH} * cardinality($1::text[]))`}
    ORDER BY codes DESC, close DESC NULLS LAST, hits DESC, document, line_from LIMIT ${MOST}`;
  const params = [words, codes, ...(near ? [near] : [])];
  const [own, rules] = await database(env.DATABASE_URL).tx(companyId, async (q) => [
    await q<Row>(from("passages p JOIN documents d USING (company_id, document_id) WHERE d.status = 'ready'", "d.name", "NULL::text"), params),
    await q<Row>(from("knowledge_passages p", "p.document", "p.version"), params),
  ] as const);
  const show = (source: Found["source"]) => (r: Row): Found => ({ source, document: r.document, version: r.version, lines: r.line_from === r.line_to ? `${r.line_from}` : `${r.line_from}-${r.line_to}`, heading: r.heading, quote: r.body, closeness: r.close === null ? null : Math.round(r.close * 100) / 100 });
  return { found: [...rules.map(show("our accountant's rule")), ...own.map(show("your document"))], by: near ? "meaning and words" : "words only" };
}
