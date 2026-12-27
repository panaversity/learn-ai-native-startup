// Step 39: the same store in Neon.
// company_skills and skill_connection_policies are forced-RLS tables keyed on
// company_id; shared_skills is the firm's, read-only to the worker and written
// only by the publish job (owner). Company reads run in the tenant transaction.

import { connectionPolicySchema, type ConnectionPolicy, type SkillVersion } from "./types.js";
import type { SkillRow, SkillStore } from "./store.js";

export interface SkillTx {
  query(text: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

export interface SkillSqlClient {
  transaction<T>(companyId: string, fn: (tx: SkillTx) => Promise<T>): Promise<T>;
  /** The publish job and the expert's shared-skill approval run as owner. */
  query(text: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

const COLUMNS = "skill_id, version, name, description, body, status, approved_by, approved_at, created_at, source_ksor_document, source_ksor_version";

function rowFrom(result: Record<string, unknown>, companyId: string | null): SkillRow {
  const source = result.source_ksor_document ? { ksorDocument: String(result.source_ksor_document), ksorVersion: String(result.source_ksor_version) } : undefined;
  return {
    companyId,
    skillId: String(result.skill_id),
    version: Number(result.version),
    name: String(result.name),
    description: String(result.description),
    body: String(result.body),
    status: String(result.status) === "approved" ? "approved" : "draft",
    ...(result.approved_by ? { approvedBy: String(result.approved_by) } : {}),
    ...(result.approved_at ? { approvedAt: new Date(result.approved_at as string).toISOString() } : {}),
    createdAt: new Date(result.created_at as string).toISOString(),
    ...(source ? { source } : {}),
  };
}

function values(companyId: string | null, row: SkillVersion): unknown[] {
  return [
    ...(companyId ? [companyId] : []),
    row.skillId,
    row.version,
    row.name,
    row.description,
    row.body,
    row.status,
    row.approvedBy ?? null,
    row.approvedAt ?? null,
    row.createdAt,
    row.source?.ksorDocument ?? null,
    row.source?.ksorVersion ?? null,
  ];
}

export function neonSkillStore(sql: SkillSqlClient): SkillStore {
  return {
    async all(companyId) {
      return sql.transaction(companyId, async (tx) => {
        const shared = await tx.query(`select ${COLUMNS} from shared_skills`);
        const own = await tx.query(`select ${COLUMNS} from company_skills`);
        return [...shared.rows.map((row) => rowFrom(row, null)), ...own.rows.map((row) => rowFrom(row, companyId))];
      });
    },
    async saveCompany(companyId, row) {
      await sql.transaction(companyId, (tx) =>
        tx.query(
          `insert into company_skills (company_id, skill_id, version, name, description, body, status, approved_by, approved_at, created_at, source_ksor_document, source_ksor_version)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          values(companyId, row),
        ),
      );
    },
    async approveCompany(companyId, skillId, version, approvedBy, approvedAt) {
      await sql.transaction(companyId, (tx) =>
        tx.query("update company_skills set status = 'approved', approved_by = $1, approved_at = $2 where skill_id = $3 and version = $4 and status = 'draft'", [
          approvedBy,
          approvedAt,
          skillId,
          version,
        ]),
      );
    },
    async saveShared(row) {
      await sql.query(
        `insert into shared_skills (skill_id, version, name, description, body, status, approved_by, approved_at, created_at, source_ksor_document, source_ksor_version)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        values(null, row),
      );
    },
    async approveShared(skillId, version, approvedBy, approvedAt) {
      await sql.query("update shared_skills set status = 'approved', approved_by = $1, approved_at = $2 where skill_id = $3 and version = $4 and status = 'draft'", [
        approvedBy,
        approvedAt,
        skillId,
        version,
      ]);
    },
    async connection(companyId) {
      return sql.transaction(companyId, async (tx) => {
        const result = await tx.query("select company_id, allowed_roles, allowed_user_ids from skill_connection_policies");
        const row = result.rows[0];
        return row
          ? connectionPolicySchema.parse({
              companyId: String(row.company_id),
              allowedRoles: row.allowed_roles,
              allowedUserIds: row.allowed_user_ids ?? [],
            })
          : null;
      });
    },
    async saveConnection(policy) {
      const parsed = connectionPolicySchema.parse(policy);
      await sql.transaction(parsed.companyId, (tx) =>
        tx.query(
          "insert into skill_connection_policies (company_id, allowed_roles, allowed_user_ids) values ($1, $2, $3) on conflict (company_id) do update set allowed_roles = excluded.allowed_roles, allowed_user_ids = excluded.allowed_user_ids",
          [parsed.companyId, parsed.allowedRoles, parsed.allowedUserIds],
        ),
      );
    },
  };
}

export type { ConnectionPolicy };
