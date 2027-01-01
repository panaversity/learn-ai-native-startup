// Why: the one place that works out who is asking, for which company, and in which role. Every door
// takes the company from here. None takes it from an address, a body, a header, a document or a model.
import { type AppGrant, withAuth } from "./auth.ts";
import { NEW_WORK, standingOf } from "./billing/plans.ts";
import { database } from "./db.ts";
import type { Caller } from "./dsor/port.ts";
import { findKey } from "./platform/keys.ts";
import type { Role } from "./roles.ts";

export type Tenant = { caller: Caller; role: Role; company: string; currency: string };
export type Visitor =
  | { kind: "stranger" }
  | { kind: "no_company"; email: string } // signed in, and a member of nothing, or no longer of the company that was open
  | { kind: "member"; email: string; /** When they last showed who they are. Using the page doesn't move it. */ signedInAt: number; tenant: Tenant };

/** Membership is read from the database each time, so a person who was removed is out on their next request. */
async function membership(env: Env, companyId: string, memberId: string, via: Caller["via"]): Promise<Tenant | null> {
  const [m] = await database(env.DATABASE_URL).tx(companyId, (q) =>
    q<{ role: Role; name: string; currency: string }>("SELECT m.role, c.name, c.currency FROM members m JOIN companies c USING (company_id) WHERE m.member_id = $1 AND m.active", [memberId]));
  return m ? { caller: { companyId, memberId, via }, role: m.role, company: m.name, currency: m.currency } : null;
}

/** True if this would start new work for a shop that hasn't paid. Asked each time, on our side: no app, page or model is believed about it.
 *  Every way in asks it: our pages and API, a key's call, an AI app's call, a chat message, and the start of a process, whoever or whatever starts it. */
export async function unpaid(env: Env, companyId: string, action: string): Promise<boolean> {
  return NEW_WORK.has(action) && !(await database(env.DATABASE_URL).tx(companyId, (q) => standingOf(q, Date.now()))).mayStart;
}

/** From the session cookie. Call it once per request. */
export async function visitorOf(request: Request, env: Env): Promise<Visitor> {
  if (!request.headers.get("cookie")) return { kind: "stranger" };
  const signedIn = await withAuth(env, (auth) => auth.api.getSession({ headers: request.headers }));
  if (!signedIn) return { kind: "stranger" };
  const { session, user } = signedIn;
  const tenant = session.activeOrganizationId ? await membership(env, session.activeOrganizationId, user.id, "direct") : null;
  return tenant ? { kind: "member", email: user.email, signedInAt: new Date(session.createdAt).getTime(), tenant } : { kind: "no_company", email: user.email };
}

/** From an AI app's token, which our sign-in made for one person and the shop they chose. */
export const tenantOfGrant = (env: Env, grant: AppGrant): Promise<Tenant | null> => membership(env, grant.companyId, grant.userId, "agent");

/** From a key of the shop's own software. It acts for the owner who made it, with their role as it is now, and within the key's scopes. */
export async function tenantOfKey(env: Env, key: string): Promise<{ tenant: Tenant; keyId: string } | null> {
  const found = await findKey(env, key);
  const tenant = found && (await membership(env, found.companyId, found.memberId, "agent"));
  return tenant && { keyId: found.keyId, tenant: { ...tenant, caller: { ...tenant.caller, within: { name: `key:${found.keyId}`, may: found.may } } } };
}

/** From a phone number its member linked while signed in. Never from what the message says. */
export async function tenantOfNumber(env: Env, number: string): Promise<Tenant | null> {
  const [link] = await database(env.DATABASE_URL).tx("", async (q) => {
    await q("SELECT set_config('app.number', $1, true)", [number]);
    return q<{ company_id: string; member_id: string }>("SELECT company_id, member_id FROM whatsapp_links WHERE number = $1", [number]);
  });
  return link ? membership(env, link.company_id, link.member_id, "agent") : null;
}
