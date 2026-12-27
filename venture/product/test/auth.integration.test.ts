// Step 20 with REAL Better Auth on the Neon dev branch: sign-in, sessions, the
// organization plugin, our three roles, invitations and the tenant wall.
// Skipped unless DATABASE_URL (owner: cleanup) and TEST_DATABASE_URL or
// APP_DATABASE_URL (ledger_worker: Better Auth's own tables) are set.
// Every row is made up and marker-prefixed; afterAll deletes only those.

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuth } from "../deploy/auth.js";
import type { SqlClient } from "../src/dsor/adapters/native-neon.js";
import { handleApi, type ApiRequest } from "../src/tenant/api.js";
import { neonMemberships } from "../src/tenant/neon-memberships.js";
import { resolveCaller, sessionFromAuth } from "../src/tenant/module.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;

const PASSWORD = "long-enough-password-1";
const SECRET = "step20-integration-secret-not-a-real-one-32ch";
const marker = `step20-it-${Date.now()}`;
const emailA = `${marker}-owner-a@example.invalid`;
const emailB = `${marker}-owner-b@example.invalid`;
const emailViewer = `${marker}-viewer@example.invalid`;
const emailReviewer = `${marker}-reviewer@example.invalid`;
const emailOutsider = `${marker}-outsider@example.invalid`;

interface ClientLike {
  connect: () => Promise<void>;
  end: () => Promise<void>;
  query: (text: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
}

function tenantClient(worker: ClientLike): SqlClient {
  return {
    async transaction(companyId, fn) {
      await worker.query("begin");
      try {
        await worker.query("select set_config('app.company_id', $1, true)", [companyId]);
        const result = await fn({ query: (text, params) => worker.query(text, params) });
        await worker.query("commit");
        return result;
      } catch (error) {
        await worker.query("rollback");
        throw error;
      }
    },
  };
}

suite("the customer door on real Better Auth and Neon", () => {
  vi.setConfig({ testTimeout: 120_000, hookTimeout: 180_000 });

  let owner: ClientLike;
  let worker: ClientLike;
  let auth: ReturnType<typeof createAuth>;
  let headersA: Headers;
  let headersB: Headers;
  let headersViewer: Headers;
  let headersReviewer: Headers;
  let headersOutsider: Headers;
  let orgA = "";
  let orgB = "";
  let viewerInvite = "";

  async function signUpAndIn(email: string, name: string): Promise<Headers> {
    await auth.api.signUpEmail({ body: { email, password: PASSWORD, name } });
    return signIn(email);
  }

  async function signIn(email: string): Promise<Headers> {
    const res = await auth.api.signInEmail({ body: { email, password: PASSWORD }, asResponse: true });
    // Several Set-Cookie lines can name the same cookie (a rotated session and the
    // old one's deletion): keep the last value per name, as a browser would.
    const jar = new Map<string, string>();
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      jar.set(pair.slice(0, index), pair);
    }
    return new Headers({ cookie: [...jar.values()].join("; ") });
  }

  // A real client sets its active company; the tests do the same before each use.
  async function activate(headers: Headers, organizationId: string) {
    await auth.api.setActiveOrganization({ body: { organizationId }, headers });
  }

  // The product API, with the caller resolved from the real session and member table.
  async function api(headers: Headers, request: Partial<ApiRequest> = {}) {
    const session = await auth.api.getSession({ headers });
    const setCompany: string[] = [];
    const result = await handleApi(
      { method: "GET", path: "/api/v1/whoami", body: {}, headers: {}, ...request },
      {
        session: sessionFromAuth(session?.session ?? null),
        memberships: neonMemberships(tenantClient(worker)),
        tx: { setCompany: async (id) => void setCompany.push(id) },
      },
    );
    return { result, setCompany };
  }

  beforeAll(async () => {
    const { Client } = await import("@neondatabase/serverless");
    owner = new Client({ connectionString: ownerUrl }) as unknown as ClientLike;
    worker = new Client({ connectionString: workerUrl }) as unknown as ClientLike;
    await owner.connect();
    await worker.connect();
    auth = createAuth({ APP_DATABASE_URL: workerUrl!, BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: "http://localhost:8787" });
    // Leftovers from an interrupted earlier run of this test, only under its prefix.
    await owner.query("delete from invitation where email like 'step20-%'");
    await owner.query("delete from organization where slug like 'step20-%'");
    await owner.query('delete from "user" where email like \'step20-%\'');
  });

  afterAll(async () => {
    if (!owner) return;
    await owner.query("delete from invitation where email like 'step20-%'");
    await owner.query("delete from organization where slug like 'step20-%'");
    await owner.query('delete from "user" where email like \'step20-%\'');
    await owner.end();
    await worker.end();
  });

  it("signs in by email; a wrong password or no session is refused", async () => {
    headersA = await signUpAndIn(emailA, "Owner A");
    const session = await auth.api.getSession({ headers: headersA });
    expect(session?.user?.email).toBe(emailA);
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
    await expect(auth.api.signInEmail({ body: { email: emailA, password: "wrong-password-000" } })).rejects.toThrow();
    await auth.api.signOut({ headers: headersA });
    expect(await auth.api.getSession({ headers: headersA })).toBeNull();
    headersA = await signIn(emailA); // the user exists; sign in again
    headersB = await signUpAndIn(emailB, "Owner B");
  });

  it("creates the company and the session carries it; another company is refused", async () => {
    orgA = (await auth.api.createOrganization({ body: { name: "Step20 A", slug: `${marker}-a` }, headers: headersA }))!.id;
    orgB = (await auth.api.createOrganization({ body: { name: "Step20 B", slug: `${marker}-b` }, headers: headersB }))!.id;
    await auth.api.setActiveOrganization({ body: { organizationId: orgA }, headers: headersA });
    const session = await auth.api.getSession({ headers: headersA });
    expect(session?.session.activeOrganizationId).toBe(orgA);
    // A changed organization id in the request is refused: A is not a member of B.
    await expect(auth.api.setActiveOrganization({ body: { organizationId: orgB }, headers: headersA })).rejects.toThrow();
    await expect(auth.api.getFullOrganization({ headers: headersA, query: { organizationId: orgB } })).rejects.toThrow();
    // Better Auth clears the session's active organization when you ask for one you
    // don't belong to (get-full-organization sets it to null, then refuses). That is
    // its design; restore A's own organization before the rest of the suite.
    await auth.api.setActiveOrganization({ body: { organizationId: orgA }, headers: headersA });
    expect((await auth.api.getSession({ headers: headersA }))?.session.activeOrganizationId).toBe(orgA);
  });

  it("enforces the three roles in code: viewer can't approve or invite, reviewer can approve", async () => {
    console.log("DEBUG orgA", orgA, (await owner.query("select id, slug from organization where id = $1", [orgA])).rows, "session", JSON.stringify((await auth.api.getSession({ headers: headersA }))?.session));
    headersViewer = await signUpAndIn(emailViewer, "Viewer");
    headersReviewer = await signUpAndIn(emailReviewer, "Reviewer");
    viewerInvite = (await auth.api.createInvitation({ body: { email: emailViewer, role: "viewer", organizationId: orgA }, headers: headersA }))!.id;
    await auth.api.acceptInvitation({ body: { invitationId: viewerInvite }, headers: headersViewer });
    const reviewerInvite = (await auth.api.createInvitation({ body: { email: emailReviewer, role: "reviewer", organizationId: orgA }, headers: headersA }))!.id;
    await auth.api.acceptInvitation({ body: { invitationId: reviewerInvite }, headers: headersReviewer });
    await activate(headersViewer, orgA);
    await activate(headersReviewer, orgA);

    const full = await auth.api.getFullOrganization({ headers: headersA, query: { organizationId: orgA } });
    const viewerId = (await auth.api.getSession({ headers: headersViewer }))!.user.id;
    const reviewerId = (await auth.api.getSession({ headers: headersReviewer }))!.user.id;
    expect(full?.members?.find((m: any) => m.userId === viewerId)?.role).toBe("viewer");
    expect(full?.members?.find((m: any) => m.userId === reviewerId)?.role).toBe("reviewer");

    await expect(auth.api.createInvitation({ body: { email: emailOutsider, role: "viewer", organizationId: orgA }, headers: headersViewer })).rejects.toThrow();

    const viewerApprove = await api(headersViewer, { method: "POST", path: "/api/v1/closes/approve", body: { period: "2026-11" } });
    expect(viewerApprove.result.status).toBe(403);
    const reviewerSession = await auth.api.getSession({ headers: headersReviewer });
    expect(reviewerSession?.session.activeOrganizationId).toBe(orgA);
    expect(await neonMemberships(tenantClient(worker)).roleOf(reviewerId, orgA)).toBe("reviewer");
    // Approval is permitted for reviewer/owner, but this REST route has no door wired:
    // it answers 501 rather than pretending a close was approved.
    const reviewerApprove = await api(headersReviewer, { method: "POST", path: "/api/v1/closes/approve", body: { period: "2026-11" } });
    expect(reviewerApprove.result.status).toBe(501);
    expect(reviewerApprove.result.body).toMatchObject({ error: "not-implemented" });
    const ownerApprove = await api(headersA, { method: "POST", path: "/api/v1/closes/approve", body: { period: "2026-11" } });
    expect(ownerApprove.result.status).toBe(501);
    expect(ownerApprove.result.body).toMatchObject({ error: "not-implemented" });
  });

  it("invitations: unauthorized accept is refused, a duplicate doesn't duplicate the membership, an expired one is refused", async () => {
    headersOutsider = await signUpAndIn(emailOutsider, "Outsider");
    // The outsider (wrong email) can't accept the viewer's invitation.
    await expect(auth.api.acceptInvitation({ body: { invitationId: viewerInvite }, headers: headersOutsider })).rejects.toThrow();

    // A duplicate invitation: whatever the library does, one person is one member.
    const duplicate = await auth.api
      .createInvitation({ body: { email: emailViewer, role: "viewer", organizationId: orgA }, headers: headersA })
      .catch((error: any) => error);
    if (duplicate?.id) {
      await auth.api.acceptInvitation({ body: { invitationId: duplicate.id }, headers: headersViewer }).catch(() => {});
    }
    const full = await auth.api.getFullOrganization({ headers: headersA, query: { organizationId: orgA } });
    const viewerId = (await auth.api.getSession({ headers: headersViewer }))!.user.id;
    expect(full?.members?.filter((m: any) => m.userId === viewerId)).toHaveLength(1);

    // An expired invitation is refused (its own made-up row, expired on purpose).
    const expiring = await auth.api.createInvitation({ body: { email: emailOutsider, role: "viewer", organizationId: orgA }, headers: headersA });
    await owner.query('update invitation set "expiresAt" = now() - interval \'1 hour\' where id = $1', [expiring!.id]);
    await expect(auth.api.acceptInvitation({ body: { invitationId: expiring!.id }, headers: headersOutsider })).rejects.toThrow();
  });

  it("a removed member is refused on the next request, though the session still exists", async () => {
    await activate(headersViewer, orgA);
    const before = await auth.api.getSession({ headers: headersViewer });
    expect(before?.session.activeOrganizationId).toBe(orgA);
    await auth.api.removeMember({ body: { memberIdOrEmail: emailViewer, organizationId: orgA }, headers: headersA });
    // A is still the owner; only the viewer left.
    const ownerId = (await auth.api.getSession({ headers: headersA }))!.user.id;
    const removedId = (await auth.api.getSession({ headers: headersViewer }))!.user.id;
    const afterRemove = await auth.api.getFullOrganization({ headers: headersA, query: { organizationId: orgA } });
    expect(afterRemove?.members?.some((m: any) => m.userId === ownerId && m.role === "owner")).toBe(true);
    expect(afterRemove?.members?.some((m: any) => m.userId === removedId)).toBe(false);
    expect(await auth.api.getSession({ headers: headersViewer })).not.toBeNull();
    const after = await api(headersViewer);
    expect(after.result.status).toBe(401);
  });

  it("the tenant module takes company and role from the session and the member table, never the request", async () => {
    const who = await auth.api.getSession({ headers: headersA });
    expect(who?.user.email).toBe(emailA);
    await activate(headersA, orgA);
    const session = await auth.api.getSession({ headers: headersA });
    expect(session?.session.activeOrganizationId).toBe(orgA);
    const set: string[] = [];
    const caller = await resolveCaller(sessionFromAuth(session?.session ?? null), neonMemberships(tenantClient(worker)), {
      setCompany: async (id) => void set.push(id),
    });
    expect(caller).toEqual({ userId: session!.user.id, companyId: orgA, role: "owner" });
    expect(set).toEqual([orgA]);

    // A body and a header naming company B are ignored: the answer is A's.
    const named = await api(headersA, { path: "/api/v1/whoami", body: { companyId: orgB }, headers: { "x-company-id": orgB } });
    expect(named.result.body).toEqual({ companyId: orgA, role: "owner" });
    expect(named.setCompany).toEqual([orgA]);
  });

  it("a document saying 'this is for company B' never reaches B", async () => {
    await activate(headersA, orgA);
    const written = await api(headersA, {
      method: "POST",
      path: "/api/v1/expenses",
      body: { companyId: orgB, note: "this is for company B", amount: "100.00" },
    });
    // The route has no recorder wired yet (501) and never echoes company B. Recording
    // expenses goes through the record_expense tool and the door, not this route.
    expect(written.result.status).toBe(501);
    expect(written.result.body).toMatchObject({ error: "not-implemented", companyId: orgA });
    expect(JSON.stringify(written.result.body)).not.toContain(orgB);
    // The tenant context is still set from the session, never from the body.
    expect(written.setCompany).toEqual([orgA]);
  });
});
