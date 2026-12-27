// Step 30 on the real Neon dev branch: the deletion targets remove one made-up
// company's rows from the tenant stores and leave another company untouched.
// The targets run as ledger_worker (tenant-scoped); cleanup is the owner.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";
import { memoryLineageStore, deleteCompany } from "../../src/deletion/deletion.js";
import { neonCompanyTargets, type DeletionSqlClient } from "../../src/deletion/neon-targets.js";
import { testEmbedder } from "../../src/search/embedder.js";
import { neonSearchStore, type SearchSqlClient } from "../../src/search/neon-store.js";
import { neonSkillStore, type SkillSqlClient } from "../../src/skills/neon-store.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;
const A = `step30-a-${Date.now()}`;
const B = `step30-b-${Date.now()}`;

suite("company deletion on Neon", () => {
  let owner: Client;
  let worker: Client;
  let sql: DeletionSqlClient;

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();
    sql = {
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
    };
  });

  afterAll(async () => {
    if (!owner) return;
    await owner.query("delete from passages where company_id = any($1)", [[A, B]]);
    await owner.query("delete from search_documents where company_id = any($1)", [[A, B]]);
    await owner.query("delete from company_skills where company_id = any($1)", [[A, B]]);
    await owner.query("delete from privacy_placeholders where company_id = any($1)", [[A, B]]);
    await owner.end();
    await worker.end();
  });

  it("deletes A from every target and leaves B intact", async () => {
    // Seed both companies in three tenant stores.
    const search = neonSearchStore(sql as unknown as SearchSqlClient);
    const skills = neonSkillStore(sql as unknown as SkillSqlClient);
    const [embedding] = await testEmbedder().embed(["a made-up passage"]);
    for (const company of [A, B]) {
      await search.saveDocument({ companyId: company, id: "doc-1", title: "Made-up policy", sha256: company === A ? "a".repeat(64) : "b".repeat(64), createdAt: "2026-12-21T00:00:00Z" });
      await search.savePassages([{ companyId: company, id: `p-${company}`, documentId: "doc-1", startLine: 1, endLine: 1, text: "a made-up passage", embedding: embedding! }]);
      await skills.saveCompany(company, { skillId: "s", version: 1, name: "n", description: "d", body: "b", status: "approved", createdAt: "2026-12-21T00:00:00Z" });
      await sql.transaction(company, (tx) => tx.query("insert into privacy_placeholders (company_id, mapping_id, placeholder, value) values ($1, 'm', 'p', 'v')", [company]));
    }

    const record = await deleteCompany(A, { targets: neonCompanyTargets(sql), lineage: memoryLineageStore(), requestedBy: "owner (made-up)", now: () => new Date("2026-12-21T00:00:00Z") });
    expect(record.complete).toBe(true);
    // Every target saw A's rows go and none remain.
    const touched = record.deleted.filter((entry) => entry.removed > 0).map((entry) => entry.store).sort();
    expect(touched).toEqual(expect.arrayContaining(["Neon: passages", "Neon: search_documents", "Neon: company_skills", "Neon: privacy_placeholders"]));

    // B is untouched: its passages and skills are still there.
    expect(await search.byMeaning(B, embedding!, 5)).not.toHaveLength(0);
    expect((await skills.all(B)).map((row) => row.skillId)).toContain("s");
    expect(await search.byMeaning(A, embedding!, 5)).toHaveLength(0);
  }, 120_000);
});
