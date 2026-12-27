// Step 33 on the real Neon dev branch: the audit log's policies and its
// append-only trigger. Everything the test writes is rolled back, because the
// trigger (by design) refuses deletes even to the owner. Assertions run as
// ledger_worker; the made-up organization and members are set up by the owner.
// Runs only with both connection strings.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;

const stamp = Date.now();
const ORG_A = `step33-org-a-${stamp}`;
const ORG_B = `step33-org-b-${stamp}`;
const OWNER_A = `step33-owner-a-${stamp}`;
const VIEWER_A = `step33-viewer-a-${stamp}`;
const OWNER_B = `step33-owner-b-${stamp}`;

suite("the audit log on Neon", () => {
  let owner: Client;
  let worker: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();
    for (const [id, name] of [
      [OWNER_A, "Made-up Owner A"],
      [VIEWER_A, "Made-up Viewer A"],
      [OWNER_B, "Made-up Owner B"],
    ] as const) {
      await owner.query('insert into "user" (id, name, email) values ($1, $2, $3) on conflict do nothing', [id, name, `${id}@example.invalid`]);
    }
    for (const [id, name, slug] of [
      [ORG_A, "Made-up A", `step33-a-${stamp}`],
      [ORG_B, "Made-up B", `step33-b-${stamp}`],
    ] as const) {
      await owner.query('insert into organization (id, name, slug, "createdAt") values ($1, $2, $3, now()) on conflict do nothing', [id, name, slug]);
    }
    await owner.query('insert into member (id, "organizationId", "userId", role, "createdAt") values ($1, $2, $3, $4, now()), ($5, $2, $6, $7, now()), ($8, $9, $10, $11, now()) on conflict do nothing', [
      `m-${stamp}-1`, ORG_A, OWNER_A, "owner",
      `m-${stamp}-2`, VIEWER_A, "viewer",
      `m-${stamp}-3`, ORG_B, OWNER_B, "owner",
    ]);
  });

  afterAll(async () => {
    if (!owner) return;
    await owner.query("delete from member where id like $1", [`m-${stamp}-%`]);
    await owner.query("delete from organization where id = any($1)", [[ORG_A, ORG_B]]);
    await owner.query('delete from "user" where id = any($1)', [[OWNER_A, VIEWER_A, OWNER_B]]);
    await owner.end();
    await worker.end();
  });

  it("inserts per company, reads owner-only, and refuses cross-company writes and any change", async () => {
    await worker.query("begin");
    try {
      const set = (key: string, value: string) => worker.query("select set_config($1, $2, true)", [key, value]);

      // Two companies write their own rows.
      await set("app.company_id", ORG_A);
      await worker.query("insert into audit_log (id, company_id, actor, action, summary, at) values ($1, $2, 'u', 'sign_in', 'signed in', now())", [`a-${stamp}`, ORG_A]);
      await set("app.company_id", ORG_B);
      await worker.query("insert into audit_log (id, company_id, actor, action, summary, at) values ($1, $2, 'u', 'sign_in', 'signed in', now())", [`b-${stamp}`, ORG_B]);

      // The owner of A reads A's row only; a viewer reads nothing; B's owner reads nothing of A's.
      await set("app.company_id", ORG_A);
      for (const [userId, expected] of [
        [OWNER_A, 1],
        [VIEWER_A, 0],
        [OWNER_B, 0],
      ] as const) {
        await set("app.user_id", userId);
        const rows = await worker.query("select id from audit_log");
        expect(rows.rows).toHaveLength(expected);
      }

      // A write naming another company is refused by the insert policy.
      await set("app.company_id", ORG_A);
      await worker.query("savepoint sp1");
      await expect(
        worker.query("insert into audit_log (id, company_id, actor, action, summary, at) values ($1, $2, 'u', 'sign_in', 'x', now())", [`c-${stamp}`, ORG_B]),
      ).rejects.toThrow();
      await worker.query("rollback to sp1");

      // No change is allowed, by the worker...
      await worker.query("savepoint sp2");
      await expect(worker.query("update audit_log set summary = 'changed' where id = $1", [`a-${stamp}`])).rejects.toThrow();
      await worker.query("rollback to sp2");
      await worker.query("savepoint sp3");
      await expect(worker.query("delete from audit_log where id = $1", [`a-${stamp}`])).rejects.toThrow();
      await worker.query("rollback to sp3");
    } finally {
      // Nothing is kept: the trigger makes the rows impossible to delete.
      await worker.query("rollback");
    }

    // ...and not by the owner either: the trigger is the last word. The row is
    // inserted and removed inside one rolled-back transaction, because a
    // committed audit row can never be deleted (that is the point).
    await owner.query("begin");
    try {
      await owner.query("insert into audit_log (id, company_id, actor, action, summary, at) values ($1, $2, 'u', 'sign_in', 'x', now())", [`owner-${stamp}`, ORG_A]);
      await owner.query("savepoint sp4");
      await expect(owner.query("delete from audit_log where id = $1", [`owner-${stamp}`])).rejects.toThrow();
      await owner.query("rollback to sp4");
    } finally {
      await owner.query("rollback");
    }
  }, 120_000);

  it("the retention policy table is readable but not writable by the worker", async () => {
    const rows = await worker.query("select data_class, decided_by from retention_policies");
    expect(rows.rows.every((row) => row.decided_by === "proposal")).toBe(true);
    await expect(worker.query("update retention_policies set keep_days = 1 where data_class = 'usage'")).rejects.toThrow();
  }, 60_000);
});
