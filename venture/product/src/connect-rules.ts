// Why: the owner decides who in the shop may connect an AI app. Asked when somebody connects, and again on every call,
// so that a person who loses the right is out at once.
import { noteAccess } from "./access-log.ts";
import { database, type Query } from "./db.ts";
import type { Caller } from "./dsor/port.ts";
import { type Role, ROLES } from "./roles.ts";
import type { Tenant } from "./tenant.ts";

export type ConnectRules = { roles: Role[]; members: string[] };
export const NOT_LET_IN = "The owner of this shop hasn't allowed you to connect an AI app.";

export const connectRules = async (q: Query): Promise<ConnectRules> => (await q<ConnectRules>("SELECT roles, members FROM connect_rules"))[0] ?? { roles: [...ROLES], members: [] };

/** The owner always may: otherwise a wrong tick would lock everyone out. */
export async function mayConnect(env: Env, { caller: { companyId, memberId }, role }: Tenant): Promise<boolean> {
  if (role === "owner") return true;
  const { roles, members } = await database(env.DATABASE_URL).tx(companyId, connectRules);
  return roles.includes(role) || members.includes(memberId);
}

export async function setConnectRules(q: Query, { companyId, memberId }: Caller, { roles, members }: ConnectRules): Promise<void> {
  const known = (await q<{ member_id: string }>("SELECT member_id FROM members WHERE active AND member_id = ANY($1)", [members])).map((m) => m.member_id);
  await q("INSERT INTO connect_rules (company_id, roles, members, changed_by) VALUES ($1, $2, $3, $4) ON CONFLICT (company_id) DO UPDATE SET roles = excluded.roles, members = excluded.members, changed_by = excluded.changed_by, changed_at = now()", [companyId, roles, known, memberId]);
  await noteAccess(q, companyId, memberId, "connect_rules", "", `roles: ${roles.join(", ") || "none"}; people: ${known.length}`);
}
