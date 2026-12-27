import type { Role } from "../core/roles.js";
import type { SqlClient } from "../dsor/adapters/native-neon.js";
import type { MembershipStore } from "./memberships.js";

const ROLES = new Set<string>(["owner", "reviewer", "viewer"]);

/**
 * The membership store over Better Auth's `member` table, read fresh on every
 * request so a removed member is refused at once. The company is the session's
 * active organization; the query is explicit about it.
 */
export function neonMemberships(client: SqlClient): MembershipStore {
  return {
    async roleOf(userId, companyId) {
      return client.transaction(companyId, async (query) => {
        const { rows } = await query.query('select role from member where "userId" = $1 and "organizationId" = $2', [userId, companyId]);
        const role = String(rows[0]?.role ?? "");
        return ROLES.has(role) ? (role as Role) : null;
      });
    },

    async remove(userId, companyId) {
      await client.transaction(companyId, async (query) => {
        await query.query('delete from member where "userId" = $1 and "organizationId" = $2', [userId, companyId]);
      });
    },
  };
}
