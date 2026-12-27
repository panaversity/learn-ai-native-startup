// Step 33: the retention policy and its scheduled deletion job. The policy is
// per data class (how long each kind of data is kept, and why), stored in the
// `retention_policies` table. The job runs per company under that company's
// tenant context and deletes only rows older than the class's cutoff.
//
// Two rules keep it safe: a class with no policy is skipped, and a policy still
// marked "proposal" is skipped too - the job never deletes under a period the
// founder has not decided.

import { randomUUID } from "node:crypto";
import { dataClassSchema, retentionPolicySchema, retentionRecordSchema, retentionRunSchema, type DataClass, type RetentionPolicy, type RetentionRecord, type RetentionRun } from "./types.js";
import { recordServiceAuditEvent, type AuditStore } from "./audit.js";

export interface RetentionPolicyStore {
  all(): Promise<RetentionPolicy[]>;
}

export function memoryRetentionPolicyStore(rows: RetentionPolicy[]): RetentionPolicyStore {
  const saved = rows.map((row) => retentionPolicySchema.parse(row));
  return {
    async all() {
      return saved.map((row) => retentionPolicySchema.parse({ ...row }));
    },
  };
}

/** The plain query shape of a Neon pool, for a table that is not tenant-scoped. */
export interface GlobalSqlQuery {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/** Neon: the policy table is global (no customer data), read-only to the worker. */
export function neonRetentionPolicyStore(sql: GlobalSqlQuery): RetentionPolicyStore {
  return {
    async all() {
      const { rows } = await sql.query("select data_class, keep_days, reason, decided_by, updated_at from retention_policies order by data_class");
      return rows.map((row) =>
        retentionPolicySchema.parse({
          dataClass: String(row.data_class),
          keepDays: Number(row.keep_days),
          reason: String(row.reason),
          decidedBy: String(row.decided_by),
          updatedAt: new Date(String(row.updated_at)).toISOString(),
        }),
      );
    },
  };
}

/**
 * One product table's expiring rows. The real targets (usage, the placeholder
 * mapping, conversations) are wired at deploy; the memory target mirrors them.
 */
export interface RetentionTarget {
  dataClass: DataClass;
  /** Deletes one company's rows older than the cutoff; returns how many went. */
  deleteExpired(companyId: string, cutoff: Date): Promise<number>;
  remaining(companyId: string): Promise<number>;
}

/** A memory table shaped like a Neon one: company_id, id, created_at. */
export function memoryRetentionTarget(dataClass: DataClass, records: RetentionRecord[]): RetentionTarget & { ids(companyId: string): string[] } {
  const className = dataClassSchema.parse(dataClass);
  const rows = records.map((record) => retentionRecordSchema.parse(record));
  return {
    dataClass: className,
    async deleteExpired(companyId, cutoff) {
      const before = rows.length;
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.companyId === companyId && new Date(rows[i]!.createdAt) < cutoff) rows.splice(i, 1);
      return before - rows.length;
    },
    async remaining(companyId) {
      return rows.filter((row) => row.companyId === companyId).length;
    },
    ids(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => row.id);
    },
  };
}

const DAY_MS = 86_400_000;

/**
 * The scheduled deletion job (a Cron Trigger at deploy). For each company, for
 * each target, it deletes rows older than the class's cutoff and records the run.
 * The database transaction sets the company, so a target can never delete another
 * company's rows; a run for company A leaves company B's expired rows alone.
 */
export async function runRetentionJob(deps: {
  companies: string[];
  policies: RetentionPolicy[];
  targets: RetentionTarget[];
  audit?: AuditStore;
  now: () => Date;
}): Promise<RetentionRun> {
  const at = deps.now();
  const policies = deps.policies.map((policy) => retentionPolicySchema.parse(policy));
  const classes = policies.map((policy) => policy.dataClass);
  if (new Set(classes).size !== classes.length) throw new Error("One retention policy per data class: a duplicate is ambiguous.");
  const companies = [...new Set(deps.companies)];
  const perCompany: RetentionRun["perCompany"] = [];

  for (const companyId of companies) {
    for (const target of deps.targets) {
      const policy = policies.find((candidate) => candidate.dataClass === target.dataClass);
      if (!policy) {
        perCompany.push({ companyId, dataClass: target.dataClass, cutAt: at.toISOString(), deleted: 0, remaining: await target.remaining(companyId), skipped: "no policy" });
        continue;
      }
      const cutAt = new Date(at.getTime() - policy.keepDays * DAY_MS);
      if (policy.decidedBy !== "founder") {
        perCompany.push({ companyId, dataClass: target.dataClass, cutAt: cutAt.toISOString(), deleted: 0, remaining: await target.remaining(companyId), skipped: "policy is a proposal" });
        continue;
      }
      const deleted = await target.deleteExpired(companyId, cutAt);
      const remaining = await target.remaining(companyId);
      perCompany.push({ companyId, dataClass: target.dataClass, cutAt: cutAt.toISOString(), deleted, remaining });
      if (deleted > 0 && deps.audit) {
        await recordServiceAuditEvent(
          companyId,
          "retention",
          {
            action: "deletion",
            targetType: `retention:${target.dataClass}`,
            summary: `Retention deleted ${deleted} ${target.dataClass} rows older than ${cutAt.toISOString().slice(0, 10)}.`,
          },
          deps.audit,
          deps.now,
        );
      }
    }
  }

  return retentionRunSchema.parse({ id: `retention-${randomUUID()}`, at: at.toISOString(), perCompany });
}
