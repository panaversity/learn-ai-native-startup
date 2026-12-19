// Proves the wall between companies, against a real Postgres (local or a Neon dev branch).
// OWNER_DATABASE_URL: the table owner. We test as the OWNER on purpose: without FORCE,
// the owner bypasses RLS, so these tests fail when FORCE is removed. That is the proof.
// WORKER_DATABASE_URL (optional): the Worker's own role, tested the same way.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { readRowsAs } from "../src/rows";

const targets = [
  ["owner role", process.env.OWNER_DATABASE_URL],
  ["worker role", process.env.WORKER_DATABASE_URL],
].filter((t): t is [string, string] => Boolean(t[1]));

if (targets.length === 0) {
  describe("row-level security", () => {
    it.skip("needs OWNER_DATABASE_URL (see NOTES.md for how to run)", () => {});
  });
}

for (const [label, url] of targets) {
  describe(`row-level security as the ${label}`, () => {
    const db = new pg.Client({ connectionString: url });
    beforeAll(async () => { await db.connect(); });
    afterAll(async () => { await db.end(); });

    it("this role cannot bypass row-level security", async () => {
      const { rows } = await db.query("SELECT rolbypassrls, rolsuper FROM pg_roles WHERE rolname = current_user");
      // If this fails for the owner role on Neon, the owner has BYPASSRLS: test with the worker role instead.
      expect(rows[0]).toEqual({ rolbypassrls: false, rolsuper: false });
    });

    it("a query as company A returns only A's rows", async () => {
      const rows = await readRowsAs(db, "demo-kiryana-a");
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.company_id === "demo-kiryana-a")).toBe(true);
    });

    it("a query as A that asks for company B returns nothing", async () => {
      const rows = await readRowsAs(db, "demo-kiryana-a", "demo-kiryana-b");
      expect(rows).toEqual([]);
    });

    it("a query with no company set returns nothing, not everything", async () => {
      const rows = await readRowsAs(db, null);
      expect(rows).toEqual([]);
    });

    it("the company setting does not leak into the next transaction", async () => {
      await readRowsAs(db, "demo-kiryana-a");
      const rows = await readRowsAs(db, null);
      expect(rows).toEqual([]);
    });
  });
}
