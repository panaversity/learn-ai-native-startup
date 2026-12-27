// Step 31 on the real Neon dev branch: the placeholder mapping is tenant-walled.
// The assertions run as ledger_worker (the Worker's own role); setup and cleanup
// as the owner. Runs only with both connection strings set. Every row is made up.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";
import { neonPlaceholderStore, type PrivacySqlClient } from "../../src/privacy/store.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;
const A = `step31-a-${Date.now()}`;
const B = `step31-b-${Date.now()}`;

suite("the placeholder mapping on Neon", () => {
  let owner: Client;
  let worker: Client;
  let store: ReturnType<typeof neonPlaceholderStore>;

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();
    const sql: PrivacySqlClient = {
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
    store = neonPlaceholderStore(sql);
  });

  afterAll(async () => {
    if (!owner) return;
    // The owner bypasses RLS, so it can remove this run's made-up rows.
    await owner.query("delete from privacy_placeholders where company_id = any($1)", [[A, B]]);
    await owner.end();
    await worker.end();
  });

  it("saves, reads, keeps B out, and purges by retention per company", async () => {
    const old = new Date("2026-11-01T00:00:00Z");
    const now = new Date("2026-12-20T00:00:00Z");
    await store.save({ companyId: A, mappingId: "m1", placeholder: "[PRIVATE_PERSON_1#aaa]", value: "Ayesha Khan", createdAt: old.toISOString() });
    await store.save({ companyId: A, mappingId: "m2", placeholder: "[PRIVATE_PERSON_1#bbb]", value: "Bilal Ahmed", createdAt: now.toISOString() });
    await store.save({ companyId: B, mappingId: "m3", placeholder: "[PRIVATE_PERSON_1#ccc]", value: "Sana Malik", createdAt: old.toISOString() });

    expect(await store.values(A, "m1")).toEqual({ "[PRIVATE_PERSON_1#aaa]": "Ayesha Khan" });
    // B cannot read A's mapping...
    expect(await store.values(B, "m1")).toEqual({});
    expect(await store.deleteMapping(B, "m1")).toBe(0);
    // ...and A's retention purge deletes only A's expired rows.
    expect(await store.deleteOlderThan(A, new Date("2026-12-01T00:00:00Z"))).toBe(1);
    expect(await store.values(A, "m1")).toEqual({});
    expect(await store.values(A, "m2")).not.toEqual({});
    expect(await store.values(B, "m3")).not.toEqual({});
    // Company erasure takes everything for A, nothing of B's.
    expect(await store.deleteCompany(A)).toBe(1);
    expect(await store.values(B, "m3")).not.toEqual({});
  }, 60_000);
});
