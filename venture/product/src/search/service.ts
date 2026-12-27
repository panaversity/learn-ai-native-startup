// Step 32: search_documents - cite or abstain.
// Meaning search (pgvector) is fused with word search (full-text) for names and
// codes. Only passages above the threshold are offered; below it the answer is
// plainly "the documents don't answer this" with an offer to ask the reviewer.
// Every result names its document and lines, and expert rules name their version.

import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { can } from "../core/roles.js";
import type { Embedder } from "./embedder.js";
import { wordScore, type KnowledgePassage, type Passage, type Ranked, type SearchStore } from "./store.js";
import { z } from "zod";

export const searchQuerySchema = z.object({ query: z.string().min(1).max(500) }).strict();
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const searchResultSchema = z
  .object({
    source: z.enum(["customer", "expert"]),
    /** The document's id, or for an expert rule its rule id. */
    document: z.string(),
    /** The document's title, or the rule's title. */
    title: z.string(),
    lines: z.object({ start: z.number().int(), end: z.number().int() }).strict().optional(),
    quote: z.string(),
    rule: z.object({ id: z.string(), version: z.string(), title: z.string() }).strict().optional(),
    score: z.number(),
  })
  .strict();

export const searchAnswerSchema = z
  .object({
    abstained: z.boolean(),
    results: z.array(searchResultSchema),
    message: z.string(),
    /** True when the documents don't answer, or when expert and customer words both match. */
    askReviewer: z.boolean(),
  })
  .strict();

export type SearchResult = z.infer<typeof searchResultSchema>;
export type SearchAnswer = z.infer<typeof searchAnswerSchema>;

export type SearchDeps = {
  store: SearchStore;
  embedder: Embedder;
  /** Cosine similarity below this is not an answer (chosen by the founder). */
  threshold: number;
  limits?: { results?: number; knowledge?: number; quoteChars?: number };
};

const RRF = 60;

/**
 * A word-only hit must share at least half the query's content words: one shared
 * ordinary word ("customer") is not evidence, while an exact code or name is one
 * or two words and matches all of them.
 */
const MIN_WORD_SHARE = 0.5;

/** Reciprocal rank fusion: one score from the meaning list and the word list. */
function fuse<T>(meaning: Array<Ranked<T>>, words: Array<Ranked<T>>, key: (item: T) => string): Array<{ item: T; score: number; meaningScore: number; wordScore: number }> {
  const rows = new Map<string, { item: T; score: number; meaningScore: number; wordScore: number }>();
  meaning.forEach((row, rank) => rows.set(key(row.item), { item: row.item, score: 1 / (RRF + rank), meaningScore: row.score, wordScore: 0 }));
  words.forEach((row, rank) => {
    const existing = rows.get(key(row.item));
    if (existing) {
      existing.score += 1 / (RRF + rank);
      existing.wordScore = row.score;
    } else {
      rows.set(key(row.item), { item: row.item, score: 1 / (RRF + rank), meaningScore: 0, wordScore: row.score });
    }
  });
  return [...rows.values()].sort((a, b) => b.score - a.score);
}

function quote(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(" "));
  return `${cut.slice(0, lastBreak > maxChars / 2 ? lastBreak : maxChars)}...`;
}

export class SearchService {
  constructor(private readonly deps: SearchDeps) {}

  async search(caller: Caller, raw: SearchQuery): Promise<SearchAnswer> {
    if (!can(caller.role, "read_books")) throw new Refused("not-allowed", "Your role cannot read the documents.");
    const { query } = searchQuerySchema.parse(raw);
    const [embedding] = await this.deps.embedder.embed([query]);
    if (!embedding) throw new Refused("embedding-failed", "The question could not be embedded.");

    const limit = this.deps.limits?.results ?? 5;
    const knowledgeLimit = this.deps.limits?.knowledge ?? 3;
    const quoteChars = this.deps.limits?.quoteChars ?? 240;

    const [meaning, words] = await Promise.all([
      this.deps.store.byMeaning(caller.companyId, embedding, 10),
      this.deps.store.byWords(caller.companyId, query, 10),
    ]);
    const passages = fuse<Passage>(meaning, words, (item) => item.id).filter((row) => row.meaningScore >= this.deps.threshold || wordScore(row.item.text, query) >= MIN_WORD_SHARE);

    const [ruleMeaning, ruleWords] = await Promise.all([
      this.deps.store.knowledgeByMeaning(embedding, 5),
      this.deps.store.knowledgeByWords(query, 5),
    ]);
    const rules = fuse<KnowledgePassage>(ruleMeaning, ruleWords, (item) => `${item.ruleId}@${item.version}#${item.line}`)
      .filter((row) => row.meaningScore >= this.deps.threshold || wordScore(row.item.text, query) >= MIN_WORD_SHARE)
      .slice(0, knowledgeLimit);

    if (passages.length === 0 && rules.length === 0) {
      return {
        abstained: true,
        results: [],
        message: "The documents don't answer this. I can ask the reviewer if you want.",
        askReviewer: true,
      };
    }

    const results: SearchResult[] = [
      ...(await Promise.all(
        passages.slice(0, limit).map(async (row) => ({
          source: "customer" as const,
          document: row.item.documentId,
          title: (await this.deps.store.documentTitle(caller.companyId, row.item.documentId)) ?? row.item.documentId,
          lines: { start: row.item.startLine, end: row.item.endLine },
          quote: quote(row.item.text, quoteChars),
          score: Math.round(row.meaningScore * 1000) / 1000,
        })),
      )),
      ...rules.map((row) => ({
        source: "expert" as const,
        document: row.item.ruleId,
        title: row.item.title,
        quote: quote(row.item.text, quoteChars),
        rule: { id: row.item.ruleId, version: row.item.version, title: row.item.title },
        score: Math.round(row.meaningScore * 1000) / 1000,
      })),
    ];

    const both = passages.length > 0 && rules.length > 0;
    return {
      abstained: false,
      results,
      message: both
        ? "Both the expert's approved rule and your own policy match. If they disagree, this goes to the reviewer instead of a choice."
        : passages.length > 0
          ? "Found passages in your documents; each cites its document and lines."
          : "Found approved expert rules; each cites its document and version.",
      askReviewer: both,
    };
  }
}
