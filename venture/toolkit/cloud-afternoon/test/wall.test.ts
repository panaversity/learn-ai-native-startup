// Proves the wall between companies against a real Postgres.
// TEST_DATABASE_URL signs in as the table's OWNER (without superuser): the
// strictest test, because only FORCE makes the policy bind an owner.
// TEST_WORKER_URL signs in as app_worker, the role the Worker uses.

import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readNotes, UnsafeRoleError } from "../src/notes.ts";

const roles = { owner: "TEST_DATABASE_URL", app_worker: "TEST_WORKER_URL" };

describe.each(Object.entries(roles))("as %s", (_role, variable) => {
  const url = process.env[variable];
  if (!url) throw new Error(`Set ${variable}, or run test/run-local.sh`);
  const db = new Client({ connectionString: url });
  beforeAll(() => db.connect());
  afterAll(() => db.end());

  it("the role can't skip the policy", async () => {
    const { rows } = await db.query(
      "SELECT rolsuper OR rolbypassrls AS skips FROM pg_roles WHERE rolname = current_user",
    );
    expect(rows).toEqual([{ skips: false }]);
  });

  it("company A sees only its own rows", async () => {
    const rows = await readNotes(db, "sample-bakery");
    expect(rows.map((r) => r.company_id)).toEqual(["sample-bakery", "sample-bakery"]);
  });

  it("company A gets nothing when it asks for company B", async () => {
    expect(await readNotes(db, "sample-bakery", "sample-toyshop")).toEqual([]);
  });

  it("no company set sees nothing, also on a connection that had one", async () => {
    await readNotes(db, "sample-bakery");
    expect(await readNotes(db, null)).toEqual([]);
  });

  it("company A can't write a row for company B", async () => {
    await db.query("BEGIN");
    await db.query("SELECT set_config('app.company_id', 'sample-bakery', true)");
    await expect(
      db.query("INSERT INTO notes VALUES ('sample-toyshop', 'planted')"),
    ).rejects.toThrow(/row-level security/);
    await db.query("ROLLBACK");
  });
});

// Found on the first deploy: the Worker was connected as Neon's own role, which
// skips the policy, and the bakery saw the toy shop's row.
describe("a role that can skip the policy", () => {
  it.each([[true], [undefined]])("is refused before any row is read (%s)", async (unsafe) => {
    const asked: string[] = [];
    const db = {
      query: async (sql: string) => {
        asked.push(sql);
        return { rows: sql.includes("rolbypassrls") ? [{ unsafe }] : [] };
      },
    } as unknown as Parameters<typeof readNotes>[0];
    await expect(readNotes(db, "sample-bakery")).rejects.toThrow(UnsafeRoleError);
    expect(asked.some((sql) => sql.includes("FROM notes"))).toBe(false);
  });
});
