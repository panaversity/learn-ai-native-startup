// Step 32: the same store in Neon, with pgvector. Every company query runs inside
// the tenant transaction (app.company_id set, forced row-level security); the
// knowledge table is shared and read-only to the worker.

import { contentWords } from "./embedder.js";
import { EMBEDDING_DIMENSIONS, type KnowledgePassage, type Passage, type Ranked, type SearchDoc, type SearchStore } from "./store.js";

export interface SearchTx {
  query(text: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

export interface SearchSqlClient {
  /** A transaction with app.company_id set; row-level security applies. */
  transaction<T>(companyId: string, fn: (tx: SearchTx) => Promise<T>): Promise<T>;
  /** A plain query: only the shared knowledge table (the publish job runs as owner). */
  query(text: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

function vector(embedding: number[]): string {
  if (embedding.length !== EMBEDDING_DIMENSIONS) throw new Error(`an embedding must have ${EMBEDDING_DIMENSIONS} dimensions, got ${embedding.length}`);
  return `[${embedding.join(",")}]`;
}

function parseVector(text: unknown): number[] {
  return String(text)
    .replace(/^\[|\]$/g, "")
    .split(",")
    .filter(Boolean)
    .map(Number);
}

const PASSAGE_COLUMNS = "id, document_id, start_line, end_line, text, embedding::text as embedding";

function passageFromRow(companyId: string, row: Record<string, unknown>): Passage {
  return {
    companyId,
    id: String(row.id),
    documentId: String(row.document_id),
    startLine: Number(row.start_line),
    endLine: Number(row.end_line),
    text: String(row.text),
    embedding: parseVector(row.embedding),
  };
}

function knowledgeFromRow(row: Record<string, unknown>): KnowledgePassage {
  return {
    ruleId: String(row.rule_id),
    version: String(row.version),
    title: String(row.title),
    line: Number(row.line),
    text: String(row.text),
    embedding: parseVector(row.embedding),
  };
}

const KNOWLEDGE_COLUMNS = "rule_id, version, title, line, text, embedding::text as embedding";

export function neonSearchStore(sql: SearchSqlClient): SearchStore {
  return {
    async saveDocument(doc: SearchDoc) {
      return sql.transaction(doc.companyId, async (tx) => {
        const result = await tx.query(
          "insert into search_documents (company_id, id, title, sha256, created_at) values ($1, $2, $3, $4, $5) on conflict do nothing returning id",
          [doc.companyId, doc.id, doc.title, doc.sha256, doc.createdAt],
        );
        return result.rows.length > 0;
      });
    },
    async documentTitle(companyId, id) {
      return sql.transaction(companyId, async (tx) => {
        const result = await tx.query("select title from search_documents where id = $1", [id]);
        return result.rows.length > 0 ? String(result.rows[0]!.title) : null;
      });
    },
    async savePassages(rows) {
      if (rows.length === 0) return;
      const companyId = rows[0]!.companyId;
      if (rows.some((row) => row.companyId !== companyId)) throw new Error("one company's passages per call");
      await sql.transaction(companyId, async (tx) => {
        for (const row of rows) {
          await tx.query(
            "insert into passages (company_id, id, document_id, start_line, end_line, text, embedding) values ($1, $2, $3, $4, $5, $6, $7::vector) on conflict do nothing",
            [row.companyId, row.id, row.documentId, row.startLine, row.endLine, row.text, vector(row.embedding)],
          );
        }
      });
    },
    async count(companyId) {
      return sql.transaction(companyId, async (tx) => Number((await tx.query("select count(*)::int as n from passages")).rows[0]!.n));
    },
    async byMeaning(companyId, embedding, limit) {
      return sql.transaction(companyId, async (tx) => {
        const result = await tx.query(
          `select ${PASSAGE_COLUMNS}, 1 - (embedding <=> $1::vector) as score from passages order by embedding <=> $1::vector limit $2`,
          [vector(embedding), limit],
        );
        return result.rows.map((row) => ({ item: passageFromRow(companyId, row), score: Number(row.score) }));
      });
    },
    async byWords(companyId, query, limit) {
      const q = contentWords(query).join(" ");
      return sql.transaction(companyId, async (tx) => {
        const result = await tx.query(
          `select ${PASSAGE_COLUMNS}, ts_rank(to_tsvector('simple', text), websearch_to_tsquery('simple', $1)) as score
           from passages where to_tsvector('simple', text) @@ websearch_to_tsquery('simple', $1)
           order by score desc limit $2`,
          [q, limit],
        );
        return result.rows.map((row) => ({ item: passageFromRow(companyId, row), score: Number(row.score) }));
      });
    },
    async knowledgeByMeaning(embedding, limit) {
      const result = await sql.query(
        `select ${KNOWLEDGE_COLUMNS}, 1 - (embedding <=> $1::vector) as score from knowledge_passages order by embedding <=> $1::vector limit $2`,
        [vector(embedding), limit],
      );
      return result.rows.map((row) => ({ item: knowledgeFromRow(row), score: Number(row.score) }));
    },
    async knowledgeByWords(query, limit) {
      const q = contentWords(query).join(" ");
      const result = await sql.query(
        `select ${KNOWLEDGE_COLUMNS}, ts_rank(to_tsvector('simple', text), websearch_to_tsquery('simple', $1)) as score
         from knowledge_passages where to_tsvector('simple', text) @@ websearch_to_tsquery('simple', $1)
         order by score desc limit $2`,
        [q, limit],
      );
      return result.rows.map((row) => ({ item: knowledgeFromRow(row), score: Number(row.score) }));
    },
    async saveKnowledge(rows) {
      for (const row of rows) {
        await sql.query(
          "insert into knowledge_passages (rule_id, version, title, line, text, embedding) values ($1, $2, $3, $4, $5, $6::vector) on conflict (rule_id, version, line) do nothing",
          [row.ruleId, row.version, row.title, row.line, row.text, vector(row.embedding)],
        );
      }
    },
    async knowledgeCount() {
      return Number((await sql.query("select count(*)::int as n from knowledge_passages")).rows[0]!.n);
    },
  };
}
