// Approvals in Neon: the claim is one insert (ON CONFLICT DO NOTHING), and the
// decision is one conditional update, both inside the tenant transaction. A
// second decision updates no row and is refused, never overwritten.

import type { SqlClient } from "../dsor/adapters/native-neon.js";
import { Refused } from "../core/errors.js";
import type { ApprovalStore } from "./approvals.js";

export function neonApprovalStore(client: SqlClient): ApprovalStore {
  return {
    async claim(companyId, intentId) {
      return client.transaction(companyId, async (query) => {
        const { rows } = await query.query(
          "insert into approvals (company_id, intent_id) values ($1, $2) on conflict (company_id, intent_id) do nothing returning intent_id",
          [companyId, intentId],
        );
        return rows.length === 1;
      });
    },

    async save(companyId, approval) {
      await client.transaction(companyId, async (query) => {
        const { rows } = await query.query(
          "update approvals set reviewer_user_id = $3, decision = $4, decided_at = $5 where company_id = $1 and intent_id = $2 and decision is null returning intent_id",
          [companyId, approval.intentId, approval.reviewerUserId, approval.decision, approval.at],
        );
        if (rows.length === 0) throw new Refused("already-decided", "This approval was already decided.");
      });
    },

    async get(companyId, intentId) {
      return client.transaction(companyId, async (query) => {
        const { rows } = await query.query(
          "select company_id, intent_id, reviewer_user_id, decision, decided_at from approvals where company_id = $1 and intent_id = $2",
          [companyId, intentId],
        );
        const row = rows[0];
        if (!row || row.decision === null || row.decision === undefined) return undefined;
        return {
          companyId: String(row.company_id),
          intentId: String(row.intent_id),
          reviewerUserId: String(row.reviewer_user_id),
          decision: row.decision as "approved" | "rejected",
          at: String(row.decided_at),
        };
      });
    },
  };
}
