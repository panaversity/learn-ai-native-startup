export type Origin = "observed" | "confirmed" | "reported" | "inferred";

export type MatterRow = { id: string; companyId: string; period: string; openedAt: string };

export type CaseRecordRow = {
  id: string;
  matterId: string;
  companyId: string;
  kind: "episode" | "claim" | "decision";
  text: string;
  origin: Origin;
  occurredAt: string;
  recordedAt: string;
  supersededBy: string | null;
  ksorVersions: string[];
  read: string[];
};

export interface CaseFileStore {
  createMatter(row: MatterRow): Promise<void>;
  getMatter(companyId: string, id: string): Promise<MatterRow | null>;
  listMatters(companyId: string): Promise<MatterRow[]>;
  append(row: CaseRecordRow): Promise<void>;
  /**
   * Appends unless an idempotency key was already used for this company; returns the
   * record that holds the key (the old one on a replay). The Neon table needs a unique
   * index on (company_id, idempotency_key) for the same guarantee.
   */
  appendOnce(row: CaseRecordRow, idempotencyKey: string): Promise<CaseRecordRow>;
  /** The only mutation: mark the old record as superseded. Its content is never edited. */
  supersede(companyId: string, matterId: string, id: string, byId: string): Promise<void>;
  /**
   * Deletion, not editing: the personal content of one record is erased (the shape, id,
   * origin and times stay), and an erasure record is appended to say what went.
   */
  eraseContent(companyId: string, matterId: string, id: string, marker: string): Promise<void>;
  list(companyId: string, matterId: string): Promise<CaseRecordRow[]>;
}

export function memoryCaseFileStore(): CaseFileStore {
  const matters: MatterRow[] = [];
  const records: CaseRecordRow[] = [];
  const byKey = new Map<string, string>(); // company:idempotency key -> record id
  return {
    async createMatter(row) {
      matters.push(row);
    },
    async getMatter(companyId, id) {
      return matters.find((matter) => matter.companyId === companyId && matter.id === id) ?? null;
    },
    async listMatters(companyId) {
      return matters.filter((matter) => matter.companyId === companyId).map((matter) => ({ ...matter }));
    },
    async append(row) {
      records.push(row);
    },
    async appendOnce(row, idempotencyKey) {
      const key = `${row.companyId}:${idempotencyKey}`;
      const existingId = byKey.get(key);
      if (existingId) {
        const existing = records.find((r) => r.id === existingId);
        if (existing) return { ...existing };
      }
      // No await between the check and the write: one write per key.
      records.push(row);
      byKey.set(key, row.id);
      return { ...row };
    },
    async supersede(companyId, matterId, id, byId) {
      const row = records.find((r) => r.companyId === companyId && r.matterId === matterId && r.id === id);
      if (row) row.supersededBy = byId;
    },
    async eraseContent(companyId, matterId, id, marker) {
      const row = records.find((r) => r.companyId === companyId && r.matterId === matterId && r.id === id);
      if (row) row.text = marker;
    },
    async list(companyId, matterId) {
      return records.filter((r) => r.companyId === companyId && r.matterId === matterId).map((r) => ({ ...r }));
    },
  };
}
