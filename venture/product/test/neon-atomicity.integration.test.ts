// The Neon stores under real row-level security: unique keys, atomic claims and
// tenant walls. Skipped unless DATABASE_URL (owner, setup) and TEST_DATABASE_URL
// (ledger_worker, assertions) are set, like rls.product.integration.test.ts.
//
// These tests prove atomicity ONLY when they run. A skipped run proves nothing.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SqlClient } from "../src/dsor/adapters/native-neon.js";
import { neonCaseFileStore } from "../src/casefile/neon-store.js";
import type { CaseRecordRow } from "../src/casefile/store.js";
import { neonApprovalStore } from "../src/worker/neon-approval-store.js";

const workerUrl = process.env.TEST_DATABASE_URL;
const adminUrl = process.env.DATABASE_URL;
const suite = workerUrl && adminUrl ? describe : describe.skip;

interface ClientLike {
  connect: () => Promise<void>;
  end: () => Promise<void>;
  query: (text: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
}

const marker = "rls-test-item1-";

// One transaction per call, the company set first - the same shape native-neon uses.
function tenantClient(worker: ClientLike): SqlClient {
  return {
    async transaction(companyId, fn) {
      await worker.query("begin");
      try {
        await worker.query("select set_config('app.company_id', $1, true)", [companyId]);
        const result = await fn({ query: (text, params) => worker.query(text, params) });
        await worker.query("commit");
        return result;
      } catch (error) {
        await worker.query("rollback");
        throw error;
      }
    },
  };
}

// Concurrent work needs its own session each: one Client is one connection.
async function withWorker<T>(admin: ClientLike | null, fn: (client: SqlClient) => Promise<T>): Promise<T> {
  const { Client } = await import("@neondatabase/serverless");
  const connection = new Client({ connectionString: workerUrl }) as unknown as ClientLike;
  await connection.connect();
  try {
    return await fn(tenantClient(connection));
  } finally {
    await connection.end();
  }
}

function record(id: string, companyId: string, matterId: string): CaseRecordRow {
  return {
    id,
    matterId,
    companyId,
    kind: "claim",
    text: `note ${id}`,
    origin: "confirmed",
    occurredAt: "2026-12-20T10:00:00.000Z",
    recordedAt: "2026-12-20T10:00:00.000Z",
    supersededBy: null,
    ksorVersions: [],
    read: [],
  };
}

suite("the Neon stores are atomic and walled", () => {
  let admin: ClientLike;
  let worker: ClientLike;

  beforeAll(async () => {
    const { Client } = await import("@neondatabase/serverless");
    admin = new Client({ connectionString: adminUrl }) as unknown as ClientLike;
    worker = new Client({ connectionString: workerUrl }) as unknown as ClientLike;
    await admin.connect();
    await worker.connect();
    await admin.query("delete from case_records where matter_id like $1", [`${marker}%`]);
    await admin.query("delete from case_matters where id like $1", [`${marker}%`]);
    await admin.query("delete from approvals where intent_id like $1", [`${marker}%`]);
    await admin.query("insert into case_matters (id, company_id, period, opened_at) values ($1, 'company-a', '2026-11', 'x'), ($2, 'company-b', '2026-11', 'x')", [
      `${marker}a`,
      `${marker}b`,
    ]);
  });

  afterAll(async () => {
    if (!admin) return;
    await admin.query("delete from case_records where matter_id like $1", [`${marker}%`]);
    await admin.query("delete from case_matters where id like $1", [`${marker}%`]);
    await admin.query("delete from approvals where intent_id like $1", [`${marker}%`]);
    await admin.end();
    if (worker) await worker.end();
  });

  it("the same idempotency key returns one record, and a retry returns it again", async () => {
    const store = neonCaseFileStore(tenantClient(worker));
    const first = await store.appendOnce(record(`${marker}r1`, "company-a", `${marker}a`), "key-1");
    const retry = await store.appendOnce(record(`${marker}r1b`, "company-a", `${marker}a`), "key-1");
    expect(retry.id).toBe(first.id);
    expect((await store.list("company-a", `${marker}a`)).filter((r) => r.id.startsWith(marker))).toHaveLength(1);
  });

  it("five concurrent inserts with one key produce one record", async () => {
    const ids = await Promise.all(
      Array.from({ length: 5 }, (_, n) =>
        withWorker(admin, (client) => neonCaseFileStore(client).appendOnce(record(`${marker}c${n}`, "company-a", `${marker}a`), "key-2")),
      ),
    );
    expect(new Set(ids.map((row) => row.id)).size).toBe(1);
  });

  it("two companies can use the same key without crossing", async () => {
    const store = neonCaseFileStore(tenantClient(worker));
    const a = await store.appendOnce(record(`${marker}same-a`, "company-a", `${marker}a`), "key-3");
    const b = await store.appendOnce(record(`${marker}same-b`, "company-b", `${marker}b`), "key-3");
    expect(a.id).not.toBe(b.id);
    expect((await store.list("company-a", `${marker}a`)).map((r) => r.id)).toContain(`${marker}same-a`);
    expect((await store.list("company-a", `${marker}b`))).toHaveLength(0);
  });

  it("ten concurrent approval claims produce exactly one winner", async () => {
    const outcomes = await Promise.all(
      Array.from({ length: 10 }, () => withWorker(admin, (client) => neonApprovalStore(client).claim("company-a", `${marker}intent-1`))),
    );
    expect(outcomes.filter(Boolean)).toHaveLength(1);
  });

  it("a replayed claim fails, and a second decision is refused", async () => {
    const store = neonApprovalStore(tenantClient(worker));
    expect(await store.claim("company-a", `${marker}intent-2`)).toBe(true);
    expect(await store.claim("company-a", `${marker}intent-2`)).toBe(false);
    await store.save("company-a", { companyId: "company-a", intentId: `${marker}intent-2`, reviewerUserId: "u", decision: "approved", at: "2026-12-20T10:00:00Z" });
    await expect(
      store.save("company-a", { companyId: "company-a", intentId: `${marker}intent-2`, reviewerUserId: "u", decision: "rejected", at: "2026-12-20T10:01:00Z" }),
    ).rejects.toThrow(/already decided/);
    expect((await store.get("company-a", `${marker}intent-2`))?.decision).toBe("approved");
  });

  it("two companies can use the same matter and record ids", async () => {
    const store = neonCaseFileStore(tenantClient(worker));
    await store.createMatter({ id: `${marker}shared`, companyId: "company-a", period: "2026-11", openedAt: "x" });
    await store.createMatter({ id: `${marker}shared`, companyId: "company-b", period: "2026-11", openedAt: "x" });
    // Tenant-safe keys: neither company's matter blocks or replaces the other's.
    expect(await store.getMatter("company-a", `${marker}shared`)).not.toBeNull();
    expect(await store.getMatter("company-b", `${marker}shared`)).not.toBeNull();
    await store.append(record(`${marker}shared-r`, "company-a", `${marker}shared`));
    await store.append(record(`${marker}shared-r`, "company-b", `${marker}shared`));
  });

  it("a record cannot belong to another company's matter", async () => {
    const store = neonCaseFileStore(tenantClient(worker));
    // ${marker}b is company-b's matter; the record says company-a.
    await expect(store.append(record(`${marker}cross`, "company-a", `${marker}b`))).rejects.toThrow();
  });

  it("the database refuses to change a decision once set", async () => {
    const store = neonApprovalStore(tenantClient(worker));
    await store.claim("company-a", `${marker}intent-3`);
    await store.save("company-a", { companyId: "company-a", intentId: `${marker}intent-3`, reviewerUserId: "u", decision: "approved", at: "2026-12-20T10:00:00Z" });
    // Even a direct SQL update, bypassing the store, is stopped by the trigger.
    await expect(
      tenantClient(worker).transaction("company-a", (query) =>
        query.query("update approvals set decision = 'rejected' where company_id = $1 and intent_id = $2", ["company-a", `${marker}intent-3`]),
      ),
    ).rejects.toThrow(/already decided/);
  });

  it("no company set reads nothing and cannot write", async () => {
    await worker.query("begin");
    try {
      const { rows } = await worker.query("select id from case_records where matter_id like $1", [`${marker}%`]);
      expect(rows).toHaveLength(0);
      await expect(
        worker.query(
          "insert into case_records (id, company_id, matter_id, kind, text, origin, occurred_at, recorded_at) values ($1, 'company-a', $2, 'claim', 'x', 'confirmed', 'x', 'x')",
          [`${marker}nowhere`, `${marker}a`],
        ),
      ).rejects.toThrow();
    } finally {
      await worker.query("rollback");
    }
  });
});
