// Step 33: the append-only audit log. The DSoR door already records every governed
// action (decision, intent, evidence, approval); this log holds what the door does
// not see - sign-ins, role changes, exports, deletions and administrator actions -
// and points at the door's record for an approval instead of copying it.
//
// Append-only by construction: the store has append and a company-scoped read, and
// no update or delete path exists (migration 0008 also refuses them in the database).
// The company always comes from the caller or the job that holds the company list.

import { randomUUID } from "node:crypto";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { MembershipStore } from "../tenant/memberships.js";
import { auditInputSchema, auditRowSchema, type AuditInput, type AuditRow } from "./types.js";

export interface AuditStore {
  append(row: AuditRow): Promise<void>;
  /**
   * One company's rows. `readerUserId` is the person asking: the Neon adapter sets
   * it as `app.user_id` so the database's owner-only policy decides. There is
   * deliberately no update or delete.
   */
  forCompany(companyId: string, readerUserId: string): Promise<AuditRow[]>;
}

function copy(row: AuditRow): AuditRow {
  // A parsed copy: a caller who edits what it read can never edit the log itself.
  return auditRowSchema.parse({ ...row });
}

export function memoryAuditStore(): AuditStore {
  const rows: AuditRow[] = [];
  return {
    async append(row) {
      rows.push(auditRowSchema.parse(row));
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId).map(copy);
    },
  };
}

/** The SqlClient shape the tenant tables already use: the company set on the transaction. */
export interface ComplianceSqlQuery {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}
export interface ComplianceSqlClient {
  transaction<T>(companyId: string, fn: (query: ComplianceSqlQuery) => Promise<T>): Promise<T>;
}

function rowFromSql(row: Record<string, unknown>): AuditRow {
  const at = new Date(String(row.at));
  return auditRowSchema.parse({
    id: String(row.id),
    companyId: String(row.company_id),
    actor: String(row.actor),
    action: String(row.action),
    ...(row.target_type == null ? {} : { targetType: String(row.target_type) }),
    ...(row.target_id == null ? {} : { targetId: String(row.target_id) }),
    summary: String(row.summary),
    ...(row.door_evidence_id == null ? {} : { doorEvidenceId: String(row.door_evidence_id) }),
    at: at.toISOString(),
  });
}

/**
 * Neon: the company is set on the transaction by the caller, and the reader's user
 * id is set transaction-locally before the read, so the `audit_log_owner_read`
 * policy (owner only) applies. A read without a user id returns nothing.
 */
export function neonAuditStore(sql: ComplianceSqlClient): AuditStore {
  return {
    async append(row) {
      const parsed = auditRowSchema.parse(row);
      await sql.transaction(parsed.companyId, (query) =>
        query.query(
          "insert into audit_log (id, company_id, actor, action, target_type, target_id, summary, door_evidence_id, at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
          [
            parsed.id,
            parsed.companyId,
            parsed.actor,
            parsed.action,
            parsed.targetType ?? null,
            parsed.targetId ?? null,
            parsed.summary,
            parsed.doorEvidenceId ?? null,
            parsed.at,
          ],
        ),
      );
    },
    async forCompany(companyId, readerUserId) {
      return sql.transaction(companyId, async (query) => {
        await query.query("select set_config('app.user_id', $1, true)", [readerUserId]);
        const { rows } = await query.query(
          "select id, company_id, actor, action, target_type, target_id, summary, door_evidence_id, at from audit_log order by at, id",
        );
        return rows.map(rowFromSql);
      });
    },
  };
}

/**
 * Records one action by a signed-in person. The company and the actor come from
 * the caller, never from the input (a company id in the input is refused).
 */
export async function recordAuditEvent(caller: Caller, input: AuditInput, store: AuditStore, now: () => Date): Promise<AuditRow> {
  const parsed = auditInputSchema.parse(input);
  const row: AuditRow = { id: `audit-${randomUUID()}`, companyId: caller.companyId, actor: caller.userId, ...parsed, at: now().toISOString() };
  await store.append(row);
  return row;
}

/**
 * Records one action by a scheduled job (the retention run, the monthly access
 * review). The company is the job's, from the company list it runs on as a
 * service identity - the same rule as the step 31 retention job.
 */
export async function recordServiceAuditEvent(
  companyId: string,
  service: string,
  input: AuditInput,
  store: AuditStore,
  now: () => Date,
): Promise<AuditRow> {
  const parsed = auditInputSchema.parse(input);
  const row: AuditRow = { id: `audit-${randomUUID()}`, companyId, actor: `service:${service}`, ...parsed, at: now().toISOString() };
  await store.append(row);
  return row;
}

/**
 * The audit entry for an approval: it names the DSoR intent and evidence the door
 * already wrote, so the two records stay one audit trail, not two copies.
 */
export function approvalAuditInput(input: { intentId: string; evidenceId: string; summary?: string }): AuditInput {
  return auditInputSchema.parse({
    action: "approval",
    targetType: "door_intent",
    targetId: input.intentId,
    doorEvidenceId: input.evidenceId,
    summary: input.summary ?? "Approval recorded by the DSoR door; its decision, intent and evidence are the record.",
  });
}

/**
 * Reads one company's audit log for its owner. The role is re-checked in the
 * membership store (the database), not taken from the caller's word.
 */
export async function readAuditLog(caller: Caller, deps: { memberships: MembershipStore; store: AuditStore }): Promise<AuditRow[]> {
  const role = await deps.memberships.roleOf(caller.userId, caller.companyId);
  if (role !== "owner") throw new Refused("forbidden", "Only the company's owner may read its audit log.");
  return deps.store.forCompany(caller.companyId, caller.userId);
}
