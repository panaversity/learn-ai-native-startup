import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { MembershipStore } from "./memberships.js";

/** What Better Auth's session gives us (the person and their active company). */
export type Session = { userId: string; companyId: string };

/** The database transaction the company is set on, with set_config(..., true). */
export interface TenantTx {
  setCompany(companyId: string): Promise<void>;
}

/**
 * The one place that works out who is calling: the user, the company and the role
 * from the session, the membership re-checked in the database, then the company
 * set on the transaction. Nothing else may take a company ID.
 */
export async function resolveCaller(session: Session | null, memberships: MembershipStore, tx: TenantTx): Promise<Caller> {
  if (!session) throw new Refused("not-signed-in", "You must be signed in.");
  const role = await memberships.roleOf(session.userId, session.companyId);
  if (!role) throw new Refused("not-a-member", "You are not a member of this company.");
  await tx.setCompany(session.companyId);
  return { userId: session.userId, companyId: session.companyId, role };
}

/**
 * The Session the tenant module needs, from Better Auth's session plus the active
 * organization on it. The company is the signed-in session's, never the request's;
 * no active company means no caller.
 */
export function sessionFromAuth(session: { userId: string; activeOrganizationId?: string | null } | null): Session | null {
  if (!session?.activeOrganizationId) return null;
  return { userId: session.userId, companyId: session.activeOrganizationId };
}
