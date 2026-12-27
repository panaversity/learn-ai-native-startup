import { Client } from "@neondatabase/serverless";
import type { NoteRow, TenantDb } from "./app.js";

/**
 * The real TenantDb: a fresh connection per call, one transaction, the company
 * set with set_config(..., true) so it is transaction-local. Deploy-only; not
 * imported by the tests, so tests need no database.
 */
export function createTenantDb(connectionString: string): TenantDb {
  return {
    async withCompany(companyId, fn) {
      const client = new Client({ connectionString });
      await client.connect();
      try {
        await client.query("begin");
        if (companyId !== null) {
          await client.query("select set_config('app.company_id', $1, true)", [companyId]);
        }
        const result = await fn({
          async rows(filterCompanyId) {
            const params: string[] = [];
            let text = "select company_id, body from notes";
            if (filterCompanyId !== undefined) {
              params.push(filterCompanyId);
              text += " where company_id = $1";
            }
            text += " order by company_id, body";
            const { rows } = await client.query(text, params);
            return rows as NoteRow[];
          },
        });
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        await client.end();
      }
    },
  };
}
