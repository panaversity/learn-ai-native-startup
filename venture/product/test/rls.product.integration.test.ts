import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The wall on the PRODUCT tables (memberships, app_rows). Setup and cleanup run
 * on the OWNER connection (DATABASE_URL); every assertion runs on the WORKER
 * connection (TEST_DATABASE_URL = ledger_worker, no BYPASSRLS, no DDL).
 */
const workerUrl = process.env.TEST_DATABASE_URL;
const adminUrl = process.env.DATABASE_URL;
const suite = workerUrl && adminUrl ? describe : describe.skip;

interface ClientLike {
  connect: () => Promise<void>;
  end: () => Promise<void>;
  query: (text: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
}

suite("row-level security on the product tables", () => {
  let admin: ClientLike;
  let worker: ClientLike;
  const marker = "rls-test-";

  beforeAll(async () => {
    const { Client } = await import("@neondatabase/serverless");
    admin = new Client({ connectionString: adminUrl }) as unknown as ClientLike;
    worker = new Client({ connectionString: workerUrl }) as unknown as ClientLike;
    await admin.connect();
    await worker.connect();
    // Seed through the owner (it bypasses the policies); the marker makes cleanup exact.
    await admin.query("delete from app_rows where body like $1", [`${marker}%`]);
    await admin.query(
      "insert into app_rows (company_id, body) values ('company-a', $1), ('company-a', $2), ('company-b', $3)",
      [`${marker}a1`, `${marker}a2`, `${marker}b1`],
    );
  });

  afterAll(async () => {
    if (!admin) return;
    await admin.query("delete from app_rows where body like $1", [`${marker}%`]);
    await admin.end();
    if (worker) await worker.end();
  });

  const asCompany = async (company: string | null, sql: string, params: unknown[] = []) => {
    await worker.query("begin");
    try {
      if (company !== null) await worker.query("select set_config('app.company_id', $1, true)", [company]);
      const { rows } = await worker.query(sql, params);
      await worker.query("commit");
      return rows;
    } catch (error) {
      await worker.query("rollback");
      throw error;
    }
  };

  it("a member of A reads only A's rows", async () => {
    const rows = await asCompany("company-a", "select company_id, body from app_rows where body like $1 order by body", [`${marker}%`]);
    expect(rows.map((r) => r.body)).toEqual([`${marker}a1`, `${marker}a2`]);
  });

  it("A asking for B's rows gets nothing", async () => {
    expect(await asCompany("company-a", "select company_id, body from app_rows where company_id = 'company-b'")).toEqual([]);
  });

  it("no company set reads nothing, not everything", async () => {
    expect(await asCompany(null, "select company_id, body from app_rows where body like $1", [`${marker}%`])).toEqual([]);
  });

  it("memberships are walled too: A sees only A's members", async () => {
    const rows = await asCompany("company-a", "select company_id, user_id from memberships order by user_id");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.company_id === "company-a")).toBe(true);
  });

  it("failing first: a permissive policy leaks every company's rows", async () => {
    await admin.query("drop policy app_rows_company on app_rows");
    await admin.query("create policy app_rows_company on app_rows using (true) with check (true)");
    try {
      const leaked = await asCompany("company-a", "select company_id from app_rows where body like $1", [`${marker}%`]);
      expect(leaked.map((r) => r.company_id).sort()).toEqual(["company-a", "company-a", "company-b"]);
    } finally {
      await admin.query("drop policy app_rows_company on app_rows");
      await admin.query(
        `create policy app_rows_company on app_rows
           using (company_id = current_setting('app.company_id', true))
           with check (company_id = current_setting('app.company_id', true))`,
      );
    }
    const rows = await asCompany("company-a", "select company_id from app_rows where body like $1", [`${marker}%`]);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.company_id === "company-a")).toBe(true);
  });
});
