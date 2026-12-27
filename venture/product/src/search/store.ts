// Step 32: where passages and their embeddings live.
// Every stored passage belongs to one company; every search is for one company.
// The knowledge passages are the exception by design: they are the expert's
// admitted rules, the same for every company, read-only.

import { contentWords, cosine } from "./embedder.js";

export type SearchDoc = { companyId: string; id: string; title: string; sha256: string; createdAt: string };

export type Passage = {
  companyId: string;
  id: string;
  documentId: string;
  startLine: number;
  endLine: number;
  text: string;
  embedding: number[];
};

export type KnowledgePassage = { ruleId: string; version: string; title: string; line: number; text: string; embedding: number[] };

export type Ranked<T> = { item: T; score: number };

/** Dimensions of bge-m3; the database column is fixed to it. */
export const EMBEDDING_DIMENSIONS = 1024;

export interface SearchStore {
  /** Saves the document unless one with the same company and content hash exists. */
  saveDocument(doc: SearchDoc): Promise<boolean>;
  documentTitle(companyId: string, id: string): Promise<string | null>;
  savePassages(rows: Passage[]): Promise<void>;
  count(companyId: string): Promise<number>;
  byMeaning(companyId: string, embedding: number[], limit: number): Promise<Array<Ranked<Passage>>>;
  byWords(companyId: string, query: string, limit: number): Promise<Array<Ranked<Passage>>>;
  knowledgeByMeaning(embedding: number[], limit: number): Promise<Array<Ranked<KnowledgePassage>>>;
  knowledgeByWords(query: string, limit: number): Promise<Array<Ranked<KnowledgePassage>>>;
  saveKnowledge(rows: KnowledgePassage[]): Promise<void>;
  knowledgeCount(): Promise<number>;
}

function words(text: string): string[] {
  return contentWords(text);
}

/** How many of the query's words the text has, 0..1. */
export function wordScore(text: string, query: string): number {
  const wanted = [...new Set(words(query))];
  if (wanted.length === 0) return 0;
  const have = new Set(words(text));
  return wanted.filter((word) => have.has(word)).length / wanted.length;
}

export function memorySearchStore(): SearchStore {
  const documents = new Map<string, SearchDoc>();
  const passages: Passage[] = [];
  const knowledge: KnowledgePassage[] = [];
  return {
    async saveDocument(doc) {
      const key = `${doc.companyId}:${doc.sha256}`;
      if (documents.has(key)) return false;
      documents.set(key, doc);
      return true;
    },
    async documentTitle(companyId, id) {
      for (const doc of documents.values()) if (doc.companyId === companyId && doc.id === id) return doc.title;
      return null;
    },
    async savePassages(rows) {
      passages.push(...rows);
    },
    async count(companyId) {
      return passages.filter((row) => row.companyId === companyId).length;
    },
    async byMeaning(companyId, embedding, limit) {
      return passages
        .filter((row) => row.companyId === companyId)
        .map((item) => ({ item, score: cosine(item.embedding, embedding) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
    async byWords(companyId, query, limit) {
      return passages
        .filter((row) => row.companyId === companyId)
        .map((item) => ({ item, score: wordScore(item.text, query) }))
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
    async knowledgeByMeaning(embedding, limit) {
      return knowledge
        .map((item) => ({ item, score: cosine(item.embedding, embedding) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
    async knowledgeByWords(query, limit) {
      return knowledge
        .map((item) => ({ item, score: wordScore(item.text, query) }))
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
    async saveKnowledge(rows) {
      knowledge.push(...rows);
    },
    async knowledgeCount() {
      return knowledge.length;
    },
  };
}
