// Step 43: where experience and memory live.
// Every read filters by company FIRST, before any ranking, sorting or limit:
// a lesson or an assignment from one company can never appear in another's
// list, count, lookup or search result. The in-memory stores here are shaped
// like the Neon tables (one row per record, company as the tenant key) so the
// SQL adapters can implement the same interfaces later.

import { cosine } from "../search/embedder.js";
import {
  experienceRecordSchema,
  isVisibleTo,
  memoryRecordSchema,
  type ExperienceRecord,
  type MemoryRecord,
} from "./types.js";

export type RankedMemory = { item: MemoryRecord; score: number };

export interface ExperienceStore {
  /** One row per finished assignment: a second row for the same assignment is refused. */
  save(record: ExperienceRecord): Promise<void>;
  /** This company's rows, and only this company's. */
  forCompany(companyId: string): Promise<ExperienceRecord[]>;
  /** The company's most recent rows, filtered by company before the limit. */
  recent(companyId: string, limit: number): Promise<ExperienceRecord[]>;
}

export interface MemoryStore {
  save(record: MemoryRecord): Promise<void>;
  /** Every status of this company's own records, for the founder's review. */
  forCompany(companyId: string): Promise<MemoryRecord[]>;
  /**
   * Approved memories this company may read, ranked by meaning. The company
   * filter runs first, so a neighbour's closer vector is never even scored.
   */
  search(companyId: string, embedding: number[], limit: number): Promise<RankedMemory[]>;
  /** A record by id, only if this company may see it. */
  byId(companyId: string, id: string): Promise<MemoryRecord | null>;
}

/** The dream's output table: candidates only, never approved memory. */
export interface CandidateStore {
  save(record: MemoryRecord): Promise<void>;
  forCompany(companyId: string): Promise<MemoryRecord[]>;
  count(companyId: string): Promise<number>;
}

export function memoryExperienceStore(): ExperienceStore {
  const rows: ExperienceRecord[] = [];
  return {
    async save(record) {
      const parsed = experienceRecordSchema.parse(record);
      if (rows.some((row) => row.id === parsed.id)) throw new Error("an experience row with that id exists");
      if (rows.some((row) => row.companyId === parsed.companyId && row.assignmentId === parsed.assignmentId)) {
        throw new Error("that assignment already has its experience row");
      }
      rows.push(parsed);
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => ({ ...row }));
    },
    async recent(companyId, limit) {
      if (!Number.isInteger(limit) || limit < 1) throw new Error("the limit is a positive whole number");
      // Company first, then newest, then the limit.
      return rows
        .filter((row) => row.companyId === companyId)
        .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
        .slice(0, limit)
        .map((row) => ({ ...row }));
    },
  };
}

export function memoryMemoryStore(): MemoryStore {
  const rows: MemoryRecord[] = [];
  return {
    async save(record) {
      const parsed = memoryRecordSchema.parse(record);
      if (rows.some((row) => row.id === parsed.id)) throw new Error("a memory row with that id exists");
      rows.push(parsed);
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => ({ ...row }));
    },
    async search(companyId, embedding, limit) {
      if (!Number.isInteger(limit) || limit < 1) throw new Error("the limit is a positive whole number");
      // The wall first: only what this company may see is ever scored.
      return rows
        .filter((row) => isVisibleTo(row, companyId))
        .filter((row) => row.status === "approved")
        .map((item) => ({ item, score: item.embedding ? cosine(item.embedding, embedding) : 0 }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((row) => ({ item: { ...row.item }, score: row.score }));
    },
    async byId(companyId, id) {
      const row = rows.filter((row) => isVisibleTo(row, companyId)).find((row) => row.id === id);
      return row ? { ...row } : null;
    },
  };
}

export function memoryCandidateStore(): CandidateStore {
  const rows: MemoryRecord[] = [];
  return {
    async save(record) {
      const parsed = memoryRecordSchema.parse(record);
      // A candidate table can never become a back door to approved memory.
      if (parsed.status !== "candidate") throw new Error("the candidate store holds candidates only");
      if (rows.some((row) => row.id === parsed.id)) throw new Error("a candidate with that id exists");
      rows.push(parsed);
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => ({ ...row }));
    },
    async count(companyId) {
      return rows.filter((row) => row.companyId === companyId).length;
    },
  };
}
