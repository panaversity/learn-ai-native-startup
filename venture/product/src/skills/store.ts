// Step 39: where skills and the connection rules live.
// Shared skills belong to the firm (no company key, read-only to the worker);
// company skills and connection rules carry the company as tenant key.

import { connectionPolicySchema, skillVersionSchema, type ConnectionPolicy, type SkillVersion } from "./types.js";

/** A skill version plus whose it is: null for the shared skill. */
export type SkillRow = SkillVersion & { companyId: string | null };

export interface SkillStore {
  /** The shared skills and this company's own, all versions, for one company. */
  all(companyId: string): Promise<SkillRow[]>;
  saveCompany(companyId: string, row: SkillVersion): Promise<void>;
  /** A person's approval of one company version; the only update allowed. */
  approveCompany(companyId: string, skillId: string, version: number, approvedBy: string, approvedAt: string): Promise<void>;
  /** The shared skill's draft and approval (the expert's, through the publish job). */
  saveShared(row: SkillVersion): Promise<void>;
  approveShared(skillId: string, version: number, approvedBy: string, approvedAt: string): Promise<void>;
  connection(companyId: string): Promise<ConnectionPolicy | null>;
  saveConnection(policy: ConnectionPolicy): Promise<void>;
}

export function memorySkillStore(): SkillStore {
  const rows: SkillRow[] = [];
  const policies = new Map<string, ConnectionPolicy>();
  const find = (companyId: string | null, skillId: string, version: number) =>
    rows.findIndex((row) => row.companyId === companyId && row.skillId === skillId && row.version === version);
  return {
    async all(companyId) {
      return rows.filter((row) => row.companyId === null || row.companyId === companyId).map((row) => ({ ...row }));
    },
    async saveCompany(companyId, row) {
      const parsed = skillVersionSchema.parse(row);
      if (find(companyId, parsed.skillId, parsed.version) >= 0) throw new Error("that version exists");
      rows.push({ ...parsed, companyId });
    },
    async approveCompany(companyId, skillId, version, approvedBy, approvedAt) {
      const index = find(companyId, skillId, version);
      if (index < 0) throw new Error("no such version");
      rows[index] = { ...rows[index]!, status: "approved", approvedBy, approvedAt };
    },
    async saveShared(row) {
      const parsed = skillVersionSchema.parse(row);
      if (find(null, parsed.skillId, parsed.version) >= 0) throw new Error("that version exists");
      rows.push({ ...parsed, companyId: null });
    },
    async approveShared(skillId, version, approvedBy, approvedAt) {
      const index = rows.findIndex((row) => row.companyId === null && row.skillId === skillId && row.version === version);
      if (index < 0) throw new Error("no such version");
      rows[index] = { ...rows[index]!, status: "approved", approvedBy, approvedAt };
    },
    async connection(companyId) {
      return policies.get(companyId) ?? null;
    },
    async saveConnection(policy) {
      policies.set(policy.companyId, connectionPolicySchema.parse(policy));
    },
  };
}
