// The governed door's stores in Neon. Every call runs inside the tenant
// transaction (the company set first), so forced row-level security applies.
// Decisions, intents and evidence are append-only; a key goes pending -> done.

import type { DecisionRow, EvidenceRow, IntentRow } from "./door.js";
import type { SqlClient } from "./adapters/native-neon.js";

export function neonDoorStores(client: SqlClient) {
  return {
    approvals: {
      async add(companyId: string, intentId: string, by: string) {
        await client.transaction(companyId, async (query) => {
          // The human decision replaces the 'requested'/'claimed' sentinel if one is there.
          const updated = await query.query(
            "update door_approvals set approved_by = $3 where company_id = $1 and intent_id = $2 and approved_by in ('requested', 'claimed')",
            [companyId, intentId, by],
          );
          if (updated.rows.length === 0) {
            await query.query("insert into door_approvals (company_id, intent_id, approved_by) values ($1, $2, $3) on conflict do nothing", [companyId, intentId, by]);
          }
        });
      },
      async has(companyId: string, intentId: string) {
        return client.transaction(companyId, async (query) => {
          const { rows } = await query.query(
            "select 1 from door_approvals where company_id = $1 and intent_id = $2 and approved_by not in ('requested', 'claimed')",
            [companyId, intentId],
          );
          return rows.length === 1;
        });
      },
      async claim(companyId: string, intentId: string) {
        return client.transaction(companyId, async (query) => {
          const updated = await query.query(
            "update door_approvals set approved_by = 'claimed' where company_id = $1 and intent_id = $2 and approved_by = 'requested' returning intent_id",
            [companyId, intentId],
          );
          if (updated.rows.length === 1) return true;
          const inserted = await query.query(
            "insert into door_approvals (company_id, intent_id, approved_by) values ($1, $2, 'claimed') on conflict do nothing returning intent_id",
            [companyId, intentId],
          );
          return inserted.rows.length === 1;
        });
      },
      async request(companyId: string, intentId: string, commandHash: string, expiresAt: string) {
        await client.transaction(companyId, (query) =>
          query.query(
            "insert into door_approvals (company_id, intent_id, approved_by, command_hash, expires_at) values ($1, $2, 'requested', $3, $4) on conflict do nothing",
            [companyId, intentId, commandHash, expiresAt],
          ),
        );
      },
      async consume(companyId: string, intentId: string, commandHash: string, now: Date) {
        return client.transaction(companyId, async (query) => {
          const updated = await query.query(
            "update door_approvals set consumed_at = $5 where company_id = $1 and intent_id = $2 and approved_by not in ('requested', 'claimed') and command_hash = $3 and consumed_at is null and expires_at > $4 returning intent_id",
            [companyId, intentId, commandHash, now.toISOString(), now.toISOString()],
          );
          if (updated.rows.length === 1) return "ok" as const;
          const { rows } = await query.query(
            "select approved_by, command_hash, expires_at, consumed_at from door_approvals where company_id = $1 and intent_id = $2",
            [companyId, intentId],
          );
          const row = rows[0] as { approved_by?: string; command_hash?: string | null; expires_at?: string | null; consumed_at?: string | null } | undefined;
          if (!row || row.approved_by === "requested" || row.approved_by === "claimed") return "not-approved" as const;
          if (!row.command_hash) return "not-bound" as const;
          if (row.consumed_at) return "already-used" as const;
          if (row.command_hash !== commandHash) return "changed-command" as const;
          return "expired" as const;
        });
      },
    },

    idempotency: {
      async claim(companyId: string, key: string): Promise<"new" | "done"> {
        return client.transaction(companyId, async (query) => {
          const inserted = await query.query(
            "insert into door_idempotency (company_id, key, state) values ($1, $2, 'pending') on conflict do nothing returning key",
            [companyId, key],
          );
          return inserted.rows.length === 1 ? "new" : "done";
        });
      },
      async complete(companyId: string, key: string, result: { result: unknown; evidenceId: string }) {
        await client.transaction(companyId, (query) =>
          query.query("update door_idempotency set state = 'done', result = $3, evidence_id = $4 where company_id = $1 and key = $2 and state = 'pending'", [
            companyId,
            key,
            JSON.stringify(result.result),
            result.evidenceId,
          ]),
        );
      },
      async result(companyId: string, key: string) {
        return client.transaction(companyId, async (query) => {
          const { rows } = await query.query("select result, evidence_id from door_idempotency where company_id = $1 and key = $2 and state = 'done'", [companyId, key]);
          if (rows.length === 0) return undefined;
          return { result: rows[0].result, evidenceId: String(rows[0].evidence_id) };
        });
      },
    },

    decisions: {
      async append(row: DecisionRow) {
        await client.transaction(row.companyId, (query) =>
          query.query(
            "insert into door_decisions (id, company_id, user_id, action, outcome, code, ksor_versions, at) values ($1, $2, $3, $4, $5, $6, $7, $8)",
            [row.id, row.companyId, row.userId, row.action, row.outcome, row.code ?? null, row.ksorVersions, row.at],
          ),
        );
      },
    },

    intents: {
      async append(row: IntentRow): Promise<IntentRow> {
        await client.transaction(row.companyId, (query) =>
          query.query("insert into door_intents (id, company_id, action, key, at) values ($1, $2, $3, $4, $5)", [row.id, row.companyId, row.action, row.key, row.at]),
        );
        return row;
      },
    },

    evidence: {
      async append(row: EvidenceRow): Promise<EvidenceRow> {
        await client.transaction(row.companyId, (query) =>
          query.query("insert into door_evidence (id, company_id, intent_id, summary, at) values ($1, $2, $3, $4, $5)", [row.id, row.companyId, row.intentId, row.summary, row.at]),
        );
        return row;
      },
    },
  };
}
