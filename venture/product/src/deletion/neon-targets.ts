// Step 30: deletion targets for the Neon stores.
// Each target deletes one company's rows inside the tenant transaction (so the
// database itself refuses another company's rows), then counts what remains.
// The table list is explicit and reviewed, never built from input.

import type { DeletionTarget } from "./deletion.js";

/** The subset of a tenant SQL client this module needs (no cross-company query). */
export interface DeletionSqlClient {
  transaction<T>(companyId: string, fn: (tx: { query(text: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }> }) => Promise<T>): Promise<T>;
}

// It must be given a TENANT-SCOPED client (the Worker's ledger_worker connection),
// never the owner connection: the owner bypasses RLS and would delete every
// company's rows. The test proves the wall on the worker connection.

/**
 * What each company-keyed table does on deletion. `delete` removes the rows;
 * `founder-decision` is recorded, not done: retention and identity choices are
 * the founder's (docs/deletion.md, stores.md).
 */
export type CompanyTableAction = "delete" | "founder-decision";
export type CompanyTable = { table: string; action: CompanyTableAction; note: string };

export const COMPANY_TABLES: readonly CompanyTable[] = [
  { table: "privacy_placeholders", action: "delete", note: "step 31: the mask mapping is personal data" },
  { table: "passages", action: "delete", note: "step 32: the search index" },
  { table: "search_documents", action: "delete", note: "step 32: the index's documents" },
  { table: "company_skills", action: "delete", note: "step 39: the company's skill versions" },
  { table: "skill_connection_policies", action: "delete", note: "step 39: who may connect" },
  { table: "app_rows", action: "delete", note: "demo rows of the tenant wall" },
  { table: "memberships", action: "founder-decision", note: "removing the company's people is the founder's call" },
  { table: "usage", action: "founder-decision", note: "billing and improvement rows; the founder sets retention" },
  { table: "case_records", action: "founder-decision", note: "append-only: erase content and append an erasure record, never delete the shape" },
  { table: "door_decisions", action: "founder-decision", note: "the governed audit trail: kept as long as the books need it" },
];

const NAME = /^[a-z][a-z0-9_]*$/;

export function neonCompanyTarget(sql: DeletionSqlClient, table: string): DeletionTarget {
  if (!NAME.test(table)) throw new Error(`not a table name: ${table}`);
  return {
    store: `Neon: ${table}`,
    async deleteCompany(companyId) {
      return sql.transaction(companyId, async (tx) => {
        const result = await tx.query(`delete from ${table} returning 1`);
        return result.rows.length;
      });
    },
    async remaining(companyId) {
      return sql.transaction(companyId, async (tx) => {
        const result = await tx.query(`select count(*)::int as n from ${table}`);
        return Number(result.rows[0]!.n);
      });
    },
  };
}

/** The targets that are certainly a company's data, for the deletion script. */
export function neonCompanyTargets(sql: DeletionSqlClient): DeletionTarget[] {
  return COMPANY_TABLES.filter((row) => row.action === "delete").map((row) => neonCompanyTarget(sql, row.table));
}
