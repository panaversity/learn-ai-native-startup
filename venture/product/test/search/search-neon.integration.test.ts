// Step 32 on the real Neon dev branch: pgvector, the tenant wall and the
// read-only knowledge table. Assertions as ledger_worker; setup/cleanup as owner.
// Runs only with both connection strings. Every row is made up.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";
import { testEmbedder } from "../../src/search/embedder.js";
import { neonSearchStore, type SearchSqlClient } from "../../src/search/neon-store.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;
const A = `step32-a-${Date.now()}`;
const B = `step32-b-${Date.now()}`;

suite("search on Neon with pgvector", () => {
  let owner: Client;
  let worker: Client;
  let store: ReturnType<typeof neonSearchStore>;
  const embedder = testEmbedder();

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();
    const sql: SearchSqlClient = {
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
    store = neonSearchStore(sql);
  });

  afterAll(async () => {
    if (!owner) return;
    await owner.query("delete from passages where company_id = any($1)", [[A, B]]);
    await owner.query("delete from search_documents where company_id = any($1)", [[A, B]]);
    await owner.end();
    await worker.end();
  });

  it("stores passages per company and never returns B's to A, even when B's is closest", async () => {
    const [aEmbedding] = await embedder.embed(["fuel for the delivery van"]);
    const [bEmbedding] = await embedder.embed(["van fuel delivery"]);
    expect(await store.saveDocument({ companyId: A, id: "doc-a", title: "A policy", sha256: "a".repeat(64), createdAt: "2026-12-20T00:00:00Z" })).toBe(true);
    expect(await store.saveDocument({ companyId: B, id: "doc-b", title: "B policy", sha256: "b".repeat(64), createdAt: "2026-12-20T00:00:00Z" })).toBe(true);
    // Same hash for A is refused: ingest is idempotent.
    expect(await store.saveDocument({ companyId: A, id: "doc-a2", title: "A again", sha256: "a".repeat(64), createdAt: "2026-12-20T00:00:00Z" })).toBe(false);
    await store.savePassages([{ companyId: A, id: "p-a", documentId: "doc-a", startLine: 1, endLine: 2, text: "A passage about rent", embedding: aEmbedding! }]);
    await store.savePassages([{ companyId: B, id: "p-b", documentId: "doc-b", startLine: 1, endLine: 2, text: "B passage about van fuel delivery", embedding: bEmbedding! }]);

    const [query] = await embedder.embed(["van fuel delivery"]);
    const forA = await store.byMeaning(A, query!, 5);
    const forB = await store.byMeaning(B, query!, 5);
    expect(forB[0]?.item.id).toBe("p-b"); // B's passage is the closest overall
    expect(forA.every((row) => row.item.companyId === A)).toBe(true);
    expect(forA.some((row) => row.item.id === "p-b")).toBe(false);
    // Word search is tenant-scoped too.
    expect((await store.byWords(A, "delivery", 5)).every((row) => row.item.companyId === A)).toBe(true);
    // The title is A's own.
    expect(await store.documentTitle(A, "doc-a")).toBe("A policy");
    expect(await store.documentTitle(A, "doc-b")).toBeNull();
  }, 60_000);

  it("the knowledge table is read-only to the worker: a write is refused", async () => {
    const [embedding] = await embedder.embed(["close the month after reconciliation"]);
    const write = worker.query(
      "insert into knowledge_passages (rule_id, version, title, line, text, embedding) values ($1, $2, $3, $4, $5, $6::vector)",
      ["rule-test", "v1", "Test", 1, "x", `[${embedding!.join(",")}]`],
    );
    await expect(write).rejects.toThrow();
  }, 60_000);
});
