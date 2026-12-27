// Step 39 on the real Neon dev branch: the skill tables' tenant wall and the
// shared table's read-only rule. Assertions as ledger_worker; cleanup as owner.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";
import { neonSkillStore, type SkillSqlClient } from "../../src/skills/neon-store.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;
const A = `step39-a-${Date.now()}`;
const B = `step39-b-${Date.now()}`;
const SHARED = `step39-shared-${Date.now()}`;

suite("skills on Neon", () => {
  let owner: Client;
  let worker: Client;
  let store: ReturnType<typeof neonSkillStore>;

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();
    const sql: SkillSqlClient = {
      async transaction(companyId, fn) {
        await worker.query("begin");
        try {
          await worker.query("select set_config('app.company_id', $1, true)", [companyId]);
          const result = await fn({ query: (text, params) => worker.query(text, params) as never });
          await worker.query("commit");
          return result;
        } catch (error) {
          await worker.query("rollback");
          throw error;
        }
      },
      query: (text, params) => worker.query(text, params) as never,
    };
    store = neonSkillStore(sql);
  });

  afterAll(async () => {
    if (!owner) return;
    await owner.query("delete from company_skills where company_id = any($1)", [[A, B]]);
    await owner.query("delete from skill_connection_policies where company_id = any($1)", [[A, B]]);
    await owner.query("delete from shared_skills where skill_id = $1", [SHARED]);
    await owner.end();
    await worker.end();
  });

  it("serves A its own skill and the shared one, never B's", async () => {
    const base = { version: 1, name: "n", description: "d", body: "b", status: "approved" as const, createdAt: "2026-12-21T00:00:00Z" };
    await store.saveCompany(A, { ...base, skillId: "a-skill" });
    await store.saveCompany(B, { ...base, skillId: "b-skill" });
    await owner.query(
      "insert into shared_skills (skill_id, version, name, description, body, status, created_at) values ($1, 1, 's', 'd', 'b', 'approved', now())",
      [SHARED],
    );
    const forA = (await store.all(A)).map((row) => row.skillId).sort();
    const forB = (await store.all(B)).map((row) => row.skillId).sort();
    expect(forA).toContain("a-skill");
    expect(forA).toContain(SHARED);
    expect(forA).not.toContain("b-skill");
    expect(forB).toContain("b-skill");
    expect(forB).not.toContain("a-skill");
  }, 60_000);

  it("keeps connection policies per company", async () => {
    await store.saveConnection({ companyId: A, allowedRoles: ["owner", "reviewer"], allowedUserIds: [] });
    expect((await store.connection(A))?.allowedRoles).toEqual(["owner", "reviewer"]);
    expect(await store.connection(B)).toBeNull();
  }, 60_000);

  it("the worker cannot write the shared skills", async () => {
    await expect(
      worker.query("insert into shared_skills (skill_id, version, name, description, body, status) values ('x', 1, 'n', 'd', 'b', 'draft')"),
    ).rejects.toThrow();
  }, 60_000);
});
