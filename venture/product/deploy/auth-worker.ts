// Stage E: the real customer door. Better Auth (organization plugin) handles
// /api/auth/*; /api/v1/* goes through the tenant module, which takes the person,
// company and role from the session and the member table - never from the request.
// Secrets: BETTER_AUTH_SECRET (and BETTER_AUTH_URL) set with `wrangler secret put`.
// To deploy this entry, set "main": "deploy/auth-worker.ts" in wrangler.jsonc.

import { Client } from "@neondatabase/serverless";
import { createAuth, type AuthEnv } from "./auth.js";
import { handleApi } from "../src/tenant/api.js";
import type { MembershipStore } from "../src/tenant/memberships.js";
import { sessionFromAuth } from "../src/tenant/module.js";

// The Durable Objects and the Workflow stay bound to this Worker.
export { ConversationDO, CoordinatorDO } from "./stage2-worker.js";
export { MonthlyClose } from "./stage3-worker.js";

type Env = AuthEnv;

// One auth instance PER REQUEST, never across requests: Workers forbids reusing a
// connection pool's I/O from the request that created it ("Cannot perform I/O on
// behalf of a different request"). The pool is closed before the request returns.
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const auth = createAuth(env);

    // Sign-in, sign-out, session, organization and invitation endpoints.
    if (url.pathname.startsWith("/api/auth/")) {
      try {
        return await auth.handler(request);
      } finally {
        await auth.close().catch(() => {});
      }
    }

    if (!url.pathname.startsWith("/api/v1/")) {
      await auth.close().catch(() => {});
      return new Response("not found", { status: 404 });
    }

    let session: Awaited<ReturnType<typeof auth.api.getSession>>;
    try {
      session = await auth.api.getSession({ headers: request.headers });
    } finally {
      await auth.close().catch(() => {});
    }
    const db = new Client({ connectionString: env.APP_DATABASE_URL });
    await db.connect();
    try {
      await db.query("begin");
      const query = (text: string, params?: unknown[]) => db.query(text, params);

      // Read fresh from Better Auth's member table on every request.
      const memberships: MembershipStore = {
        async roleOf(userId, companyId) {
          const { rows } = await query('select role from member where "userId" = $1 and "organizationId" = $2', [userId, companyId]);
          const role = String(rows[0]?.role ?? "");
          return role === "owner" || role === "reviewer" || role === "viewer" ? role : null;
        },
        async remove() {
          throw new Error("Better Auth owns membership changes.");
        },
      };

      const body = request.method === "GET" ? {} : ((await request.json().catch(() => ({}))) as Record<string, unknown>);
      const result = await handleApi(
        { method: request.method, path: url.pathname, body, headers: Object.fromEntries(request.headers) },
        {
          session: sessionFromAuth(session?.session ?? null),
          memberships,
          tx: {
            async setCompany(companyId) {
              await query("select set_config('app.company_id', $1, true)", [companyId]);
            },
          },
        },
      );
      await db.query("commit");
      return Response.json(result.body, { status: result.status });
    } catch (error) {
      await db.query("rollback");
      throw error;
    } finally {
      await db.end();
    }
  },
};
