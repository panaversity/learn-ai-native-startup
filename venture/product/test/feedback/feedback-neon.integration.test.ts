// Step 26 and 43 on the real Neon dev branch: the feedback intake table and the
// learning tables sit under the tenant wall, and feedback items are append-only
// for the worker. Assertions as ledger_worker; cleanup as owner.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";
import type { Caller } from "../../src/core/context.js";
import { recordFeedback, type FeedbackRow, type FeedbackStore } from "../../src/feedback/feedback.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;
const A = `step26-a-${Date.now()}`;
const B = `step26-b-${Date.now()}`;

suite("feedback and learning tables on Neon", () => {
  let owner: Client;
  let worker: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();
  });

  afterAll(async () => {
    if (owner) {
      await owner.query("delete from feedback_items where company_id = any($1)", [[A, B]]);
      await owner.query("delete from experience where company_id = any($1)", [[A, B]]);
      await owner.query("delete from memory where company_id = any($1)", [[A, B]]);
      await owner.query("delete from memory_candidates where company_id = any($1)", [[A, B]]);
      await owner.end();
    }
    if (worker) await worker.end();
  });

  async function asWorker<T>(companyId: string, fn: () => Promise<T>): Promise<T> {
    await worker.query("begin");
    try {
      await worker.query("select set_config('app.company_id', $1, true)", [companyId]);
      const result = await fn();
      await worker.query("commit");
      return result;
    } catch (error) {
      await worker.query("rollback");
      throw error;
    }
  }

  function storeFor(companyId: string): FeedbackStore {
    return {
      async append(row: FeedbackRow) {
        await worker.query(
          "insert into feedback_items (id, company_id, kind, job_id, description, at) values ($1, $2, $3, $4, $5, $6)",
          [row.id, row.companyId, row.kind, row.jobId, row.description, row.at],
        );
      },
      async forCompany() {
        const result = await worker.query(
          "select id, company_id, kind, job_id, description, at from feedback_items where company_id = $1 order by at",
          [companyId],
        );
        return result.rows.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          companyId: String(r.company_id),
          kind: r.kind as FeedbackRow["kind"],
          jobId: String(r.job_id),
          description: String(r.description),
          at: new Date(String(r.at)).toISOString(),
        }));
      },
    };
  }

  it("keeps A's feedback to A and lets a worker add rows only for its own company", async () => {
    const callerA: Caller = { userId: "owner-a", companyId: A, role: "owner" };
    const callerB: Caller = { userId: "owner-b", companyId: B, role: "owner" };
    const now = () => new Date("2026-12-24T10:00:00Z");

    const idA = await asWorker(A, () => recordFeedback(callerA, { kind: "bug", jobId: "job-a", description: "Wrong total." }, storeFor(A), now));
    const idB = await asWorker(B, () => recordFeedback(callerB, { kind: "request", jobId: "job-b", description: "Export to CSV." }, storeFor(B), now));

    const seenByA = await asWorker(A, () => worker.query("select id, company_id from feedback_items where company_id = $1", [A]));
    const seenByB = await asWorker(B, () => worker.query("select id, company_id from feedback_items"));
    expect(seenByA.rows.map((r: Record<string, unknown>) => r.id)).toEqual([idA]);
    expect(seenByB.rows.map((r: Record<string, unknown>) => r.id)).toEqual([idB]);
    expect(seenByB.rows.every((r: Record<string, unknown>) => r.company_id === B)).toBe(true);
  });

  it("refuses a worker insert for another company and any update or delete", async () => {
    await expect(
      asWorker(A, () =>
        worker.query(
          "insert into feedback_items (id, company_id, kind, job_id, description) values ($1, $2, 'bug', 'job-x', 'Cross tenant.')",
          [`bad-${Date.now()}`, B],
        ),
      ),
    ).rejects.toThrow(/row-level security|violates/i);

    await expect(
      asWorker(A, () => worker.query("update feedback_items set description = 'changed' where company_id = $1", [A])),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      asWorker(A, () => worker.query("delete from feedback_items where company_id = $1", [A])),
    ).rejects.toThrow(/permission denied/i);
  });

  it("refuses an unknown feedback kind at the database", async () => {
    await expect(
      asWorker(A, () =>
        worker.query(
          "insert into feedback_items (id, company_id, kind, job_id, description) values ($1, $2, 'complaint', 'job-x', 'Bad kind.')",
          [`bad-kind-${Date.now()}`, A],
        ),
      ),
    ).rejects.toThrow(/check constraint|violates/i);
  });

  it("keeps experience and memory under the tenant wall, with shared memory read-only across companies", async () => {
    const exp = `exp-${Date.now()}`;
    await asWorker(A, () =>
      worker.query(
        `insert into experience (id, company_id, assignment_id, finished_at, what_happened, worker_output, outcome, correlation_id, provenance)
         values ($1, $2, 'as-1', now(), 'closed a month', 'output', 'accepted', 'job-1', '[{"kind":"experience","id":"e1"}]'::jsonb)`,
        [exp, A],
      ),
    );
    const ownExp = await asWorker(A, () => worker.query("select id from experience where company_id = $1", [A]));
    const otherExp = await asWorker(B, () => worker.query("select id from experience where company_id = $1", [A]));
    expect(ownExp.rows.map((r: Record<string, unknown>) => r.id)).toContain(exp);
    expect(otherExp.rows).toEqual([]);

    // Owner writes three memory rows: A's company lesson, A's shared approved lesson, and B's own lesson.
    const memCompany = `mem-a-${Date.now()}`;
    const memShared = `mem-shared-${Date.now()}`;
    const memB = `mem-b-${Date.now()}`;
    await owner.query(
      `insert into memory (id, company_id, scope, status, lesson, evidence, author_model_id, version, created_at)
       values ($1, $2, 'company', 'approved', 'A private lesson', '[]'::jsonb, 'm', 1, now()),
              ($3, $2, 'shared', 'approved', 'Shared lesson', '[]'::jsonb, 'm', 1, now()),
              ($4, $5, 'company', 'approved', 'B lesson', '[]'::jsonb, 'm', 1, now())`,
      [memCompany, A, memShared, memB, B],
    );
    const seenByB = await asWorker(B, () => worker.query("select id from memory"));
    const ids = seenByB.rows.map((r: Record<string, unknown>) => r.id);
    expect(ids).toContain(memB);
    expect(ids).toContain(memShared);
    expect(ids).not.toContain(memCompany);

    const candidate = `cand-${Date.now()}`;
    await asWorker(A, () =>
      worker.query(
        "insert into memory_candidates (id, company_id, lesson, evidence, author_model_id, created_at) values ($1, $2, 'Candidate lesson', '[]'::jsonb, 'm', now())",
        [candidate, A],
      ),
    );
    const candidatesForB = await asWorker(B, () => worker.query("select id from memory_candidates where company_id = $1", [A]));
    expect(candidatesForB.rows).toEqual([]);
    await expect(
      asWorker(A, () => worker.query("update memory_candidates set lesson = 'changed' where id = $1", [candidate])),
    ).rejects.toThrow(/permission denied/i);
  });
});
