import type { Role } from "../core/roles.js";

export type Membership = { userId: string; companyId: string; role: Role };

export interface MembershipStore {
  /** Read fresh from the database on every request: a removed member is refused at once. */
  roleOf(userId: string, companyId: string): Promise<Role | null>;
  remove(userId: string, companyId: string): Promise<void>;
}

/** The in-memory stand-in with the same interface as the Neon table. */
export function memoryMemberships(rows: Membership[]): MembershipStore {
  const roles = new Map(rows.map((row) => [`${row.userId}|${row.companyId}`, row.role]));
  return {
    async roleOf(userId, companyId) {
      return roles.get(`${userId}|${companyId}`) ?? null;
    },
    async remove(userId, companyId) {
      roles.delete(`${userId}|${companyId}`);
    },
  };
}
