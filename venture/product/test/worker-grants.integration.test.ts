import { describe, expect, it } from "vitest";

/**
 * The guard: the Worker's role must hold EXACTLY the privileges the migrations
 * intend. Neon's scoped read_write access can auto-grant on new tables, so any
 * extra grant fails here. It connects as ledger_worker (TEST_DATABASE_URL) and
 * reads its own grants from the catalog; it needs no DDL.
 *
 * Known limits: grants are grouped by table name, not schema; and membership in
 * another role with BYPASSRLS (reachable with SET ROLE) is not checked.
 */
const workerUrl = process.env.TEST_DATABASE_URL;
const suite = workerUrl ? describe : describe.skip;

// Update this map deliberately, in the same change as a migration.
const INTENDED = new Map([
  ["accounts", "SELECT"],
  ["app_rows", "DELETE,INSERT,SELECT,UPDATE"],
  ["approvals", "INSERT,SELECT"],
  ["case_matters", "INSERT,SELECT"],
  ["case_records", "INSERT,SELECT"],
  ["documents", "INSERT,SELECT"],
  ["door_approvals", "INSERT,SELECT"],
  ["door_decisions", "INSERT,SELECT"],
  ["door_evidence", "INSERT,SELECT"],
  ["door_idempotency", "INSERT,SELECT,UPDATE"],
  ["door_intents", "INSERT,SELECT"],
  ["entries", "INSERT,SELECT"],
  ["memberships", "SELECT"],
  ["periods", "INSERT,SELECT"],
  ["transactions", "SELECT"],
  ["usage", "INSERT,SELECT"],
  // Better Auth's seven tables (migrations/0004_better_auth.sql). It needs full
  // CRUD on its own tables only - sign-in runs before any company is known - and
  // no DDL. These are the minimum for it to function; nothing else is granted.
  ["account", "DELETE,INSERT,SELECT,UPDATE"],
  ["invitation", "DELETE,INSERT,SELECT,UPDATE"],
  ["member", "DELETE,INSERT,SELECT,UPDATE"],
  ["organization", "DELETE,INSERT,SELECT,UPDATE"],
  ["session", "DELETE,INSERT,SELECT,UPDATE"],
  ["user", "DELETE,INSERT,SELECT,UPDATE"],
  ["verification", "DELETE,INSERT,SELECT,UPDATE"],
]);

// notes comes from the shared development environment (the cloud-afternoon
// toolkit), not from migrations 0001-0003. On a fresh database it does not exist
// and its absence must not fail the guard; when it exists, its privileges must be
// exactly these - never silently ignored.
const NOTES_ONLY_ON_DEV = "DELETE,INSERT,SELECT,UPDATE";

suite("ledger_worker holds only the intended privileges", () => {
  it("matches the intended table grants exactly", async () => {
    const { Client } = await import("@neondatabase/serverless");
    const client = new Client({ connectionString: workerUrl }) as unknown as {
      connect: () => Promise<void>;
      end: () => Promise<void>;
      query: (text: string) => Promise<{ rows: Array<Record<string, unknown>> }>;
    };
    await client.connect();
    try {
      const { rows } = await client.query(
        `select table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges
           from information_schema.role_table_grants
          where grantee = current_user
          group by table_name
          order by table_name`,
      );
      const actual = new Map(rows.map((row) => [String(row.table_name), String(row.privileges)]));
      const notes = (await client.query("select to_regclass('public.notes') as oid")).rows[0]?.oid ?? null;
      const intended = new Map(INTENDED);
      if (notes !== null) intended.set("notes", NOTES_ONLY_ON_DEV);
      expect(actual).toEqual(intended);

      // PUBLIC is a pseudo-role, not a worker grant: it must hold nothing on
      // any table in the schema, or the worker would have privileges the map
      // above cannot see. aclexplode: grantee 0 is PUBLIC.
      const publicGrants = await client.query(
        `select c.relname as table_name, string_agg(g.privilege_type, ',' order by g.privilege_type) as privileges
           from pg_class c, aclexplode(c.relacl) g
          where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and g.grantee = 0
          group by c.relname
          order by c.relname`,
      );
      expect(new Map(publicGrants.rows.map((row) => [String(row.table_name), String(row.privileges)]))).toEqual(new Map());

      // Column-level grants are invisible to role_table_grants: pin them here.
      const columns = await client.query(
        `select has_column_privilege(current_user, 'case_records', 'superseded_by', 'UPDATE') as case_supersede,
                has_column_privilege(current_user, 'case_records', 'text', 'UPDATE') as case_text,
                has_column_privilege(current_user, 'approvals', 'decision', 'UPDATE') as approval_decision,
                has_column_privilege(current_user, 'approvals', 'claimed_at', 'UPDATE') as approval_claimed_at`,
      );
      expect(columns.rows[0]).toEqual({
        case_supersede: true,
        case_text: false,
        approval_decision: true,
        approval_claimed_at: false,
      });
    } finally {
      await client.end();
    }
  });

  it("has no DDL on the schema, and no BYPASSRLS", async () => {
    const { Client } = await import("@neondatabase/serverless");
    const client = new Client({ connectionString: workerUrl }) as unknown as {
      connect: () => Promise<void>;
      end: () => Promise<void>;
      query: (text: string) => Promise<{ rows: Array<Record<string, unknown>> }>;
    };
    await client.connect();
    try {
      const ddl = await client.query("select has_schema_privilege(current_user, 'public', 'create') as can_create");
      expect(ddl.rows[0]?.can_create).toBe(false);
      const role = await client.query("select rolbypassrls from pg_roles where rolname = current_user");
      expect(role.rows[0]?.rolbypassrls).toBe(false);
    } finally {
      await client.end();
    }
  });
});
