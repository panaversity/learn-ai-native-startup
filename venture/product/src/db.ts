// Why: the only way to Postgres. Each piece of work is one transaction with one company set,
// so the row-level policies can do their job.
import { Client } from "pg";

export type Query = <T extends Record<string, unknown>>(sql: string, values?: unknown[]) => Promise<T[]>;
export type Db = { tx<T>(companyId: string, work: (q: Query) => Promise<T>, memberId?: string): Promise<T> };

/** We couldn't reach the database, so nothing in this transaction happened. */
export class StoreUnavailable extends Error {}

export function database(url: string): Db {
  return {
    async tx(companyId, work, memberId = "") {
      const client = new Client({ connectionString: url, connectionTimeoutMillis: 5_000, query_timeout: 10_000 });
      client.on("error", () => {}); // a dropped connection also fails the query below
      try {
        await client.connect();
      } catch (error) {
        throw new StoreUnavailable("The database can't be reached", { cause: error });
      }
      try {
        await client.query("BEGIN");
        // The person is only for the access log. No policy trusts it.
        await client.query("SELECT set_config('app.company_id', $1, true), set_config('app.member_id', $2, true)", [companyId, memberId]);
        const result = await work(async (sql, values) => (await client.query(sql, values)).rows);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        await client.end().catch(() => {});
      }
    },
  };
}
