import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Real-database proof of the tenant wall. Setup and cleanup run on the OWNER
 * connection (DATABASE_URL): they need DDL. The four assertions run on the
 * WORKER connection (TEST_DATABASE_URL, the ledger_worker role: no BYPASSRLS,
 * no DDL). Without both, the suite is skipped.
 */
const workerUrl = process.env.TEST_DATABASE_URL;
const adminUrl = process.env.DATABASE_URL;
const suite = workerUrl && adminUrl ? describe : describe.skip;

interface Row {
  company_id: string;
  body: string;
}

suite("row-level security against real Postgres", () => {
  let admin: {
    connect: () => Promise<void>;
    end: () => Promise<void>;
    query: (text: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
  };
  let worker: typeof admin;
  let asCompany: (company: string | null, filter?: string) => Promise<Row[]>;

  beforeAll(async () => {
    const { Client } = await import("@neondatabase/serverless");
    admin = new Client({ connectionString: adminUrl }) as unknown as typeof admin;
    worker = new Client({ connectionString: workerUrl }) as unknown as typeof admin;
    await admin.connect();
    await worker.connect();

    // Setup: the owner, because it is DDL.
    await admin.query("drop table if exists rls_probe_notes");
    await admin.query("create table rls_probe_notes (company_id text not null, body text not null)");
    await admin.query("alter table rls_probe_notes enable row level security");
    await admin.query("alter table rls_probe_notes force row level security");
    await admin.query(
      `create policy rls_probe_notes_company on rls_probe_notes
         using (company_id = current_setting('app.company_id', true))
         with check (company_id = current_setting('app.company_id', true))`,
    );
    await admin.query("insert into rls_probe_notes values ('acme', 'acme-1'), ('acme', 'acme-2'), ('beta', 'beta-1')");

    // The assertions' one query path, on the worker's connection.
    asCompany = async (company, filter) => {
      await worker.query("begin");
      try {
        if (company !== null) {
          await worker.query("select set_config('app.company_id', $1, true)", [company]);
        }
        const text = filter
          ? "select company_id, body from rls_probe_notes where company_id = $1 order by body"
          : "select company_id, body from rls_probe_notes order by body";
        const { rows } = await worker.query(text, filter ? [filter] : undefined);
        await worker.query("commit");
        return rows;
      } catch (error) {
        await worker.query("rollback");
        throw error;
      }
    };
  });

  afterAll(async () => {
    if (!admin) return;
    // Cleanup: the owner again, and it leaves no table behind.
    await admin.query("drop table if exists rls_probe_notes");
    await admin.end();
    if (worker) await worker.end();
  });

  it("returns only company A's rows", async () => {
    const rows = await asCompany("acme");
    expect(rows.map((r) => r.body)).toEqual(["acme-1", "acme-2"]);
  });

  it("returns nothing when A asks for B's rows", async () => {
    expect(await asCompany("acme", "beta")).toEqual([]);
  });

  it("returns nothing, not everything, when no company is set", async () => {
    expect(await asCompany(null)).toEqual([]);
  });

  // Re-aimed from FORCE to the policy itself: FORCE only affects the table's
  // owner, and the worker is not the owner. What guards the worker is the policy,
  // so this test removes it and shows the leak it prevents.
  it("failing first: with a permissive policy the worker reads every row", async () => {
    await admin.query("drop policy rls_probe_notes_company on rls_probe_notes");
    await admin.query("create policy rls_probe_notes_company on rls_probe_notes using (true) with check (true)");
    try {
      expect(await asCompany("acme")).toHaveLength(3);
    } finally {
      await admin.query("drop policy rls_probe_notes_company on rls_probe_notes");
      await admin.query(
        `create policy rls_probe_notes_company on rls_probe_notes
           using (company_id = current_setting('app.company_id', true))
           with check (company_id = current_setting('app.company_id', true))`,
      );
    }
    expect(await asCompany("acme")).toHaveLength(2);
  });
});
