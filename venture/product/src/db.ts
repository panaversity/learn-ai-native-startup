// Why: the only way to Postgres. Each piece of work is one transaction with one company set,
// so the row-level policies can do their job.
import { Client, Pool, type PoolClient } from "pg";

export type Query = <T extends Record<string, unknown>>(sql: string, values?: unknown[]) => Promise<T[]>;
export type Db = { tx<T>(companyId: string, work: (q: Query) => Promise<T>, memberId?: string): Promise<T> };

/** We couldn't reach the database, so nothing in this transaction happened. */
export class StoreUnavailable extends Error {}

const FULL = "53300"; // Postgres has no connection left. In a busy minute one is free again a moment later
const TRIES = 6; // about six seconds in all

/** Tries a connection again while Postgres is full. Nothing has begun yet, so that is safe. */
async function patiently<T>(connect: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await connect();
    } catch (error) {
      if ((error as { code?: string }).code !== FULL || attempt === TRIES) throw error;
      await new Promise((r) => setTimeout(r, 100 * 2 ** attempt * (0.5 + Math.random()))); // not all at the same moment
    }
  }
}

/** For the sign-in library, which wants a pool of its own. */
export class PatientPool extends Pool {
  override connect(): Promise<PoolClient>;
  override connect(done: (error: Error | undefined, client: PoolClient | undefined, release: (release?: unknown) => void) => void): void;
  override connect(done?: (error: Error | undefined, client: PoolClient | undefined, release: (release?: unknown) => void) => void): Promise<PoolClient> | void {
    const client = patiently(() => super.connect());
    if (!done) return client;
    client.then((c) => done(undefined, c, (e) => c.release(e as Error)), (e: Error) => done(e, undefined, () => {}));
  }
}

const connected = (url: string) => patiently(async () => {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5_000, query_timeout: 10_000 });
  client.on("error", () => {}); // a dropped connection also fails the query that follows
  try {
    await client.connect();
    return client;
  } catch (error) {
    await client.end().catch(() => {});
    throw error;
  }
}).catch((error: unknown) => { throw new StoreUnavailable("The database can't be reached", { cause: error }); });

export function database(url: string): Db {
  return {
    async tx(companyId, work, memberId = "") {
      const client = await connected(url);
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
