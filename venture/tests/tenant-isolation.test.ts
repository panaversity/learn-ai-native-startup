import { Client } from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";

const { TEST_DATABASE_URL, COMPANY_A, COMPANY_B } = process.env;
const db = new Client({ connectionString: TEST_DATABASE_URL }); // the Worker's role
let tables: { name: string; forced: boolean; owns: boolean }[] = [];

beforeAll(async () => {
  if (!TEST_DATABASE_URL || !COMPANY_A || !COMPANY_B) throw new Error("Set test env vars");
  await db.connect();
  ({ rows: tables } = await db.query(`
    select format('%I.%I', n.nspname, c.relname) as name,
           c.relrowsecurity and c.relforcerowsecurity as forced,
           pg_has_role(current_user, c.relowner, 'member') as owns
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid
    where c.relkind in ('r','p') and a.attname = 'company_id' and not a.attisdropped
      and n.nspname not in ('pg_catalog','information_schema')`));
});
afterAll(() => db.end());

test("runtime role cannot bypass row-level security", async () => {
  const { rows } = await db.query(
    "select rolsuper, rolbypassrls from pg_roles where rolname = current_user");
  expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
  expect(tables.length).toBeGreaterThan(0);
  for (const t of tables) expect(t, t.name).toMatchObject({ forced: true, owns: false });
});

test("no company set means no rows", async () => {
  for (const t of tables) {
    const { rows } = await db.query(`select count(*)::int as n from ${t.name}`);
    expect(rows[0].n, t.name).toBe(0);
  }
});

test("each company sees only its own rows with no filter", async () => {
  for (const company of [COMPANY_A, COMPANY_B]) {
    let own = 0;
    await db.query("begin");
    try {
      await db.query("select set_config('app.company_id', $1, true)", [company]);
      for (const t of tables) {
        const { rows } = await db.query(
          `select count(*)::int as total,
                  (count(*) filter (where company_id::text is distinct from $1))::int as foreign_rows
           from ${t.name}`, [company]);
        expect(rows[0].foreign_rows, t.name).toBe(0);
        own += rows[0].total;
      }
    } finally {
      await db.query("rollback");
    }
    expect(own).toBeGreaterThan(0);
  }
});
