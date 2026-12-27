// Stage 4 (reduced): the tenant module with a SEEDED DEMO SESSION. The company
// always comes from the session, never from request input or a tool argument.
// Better Auth with its organization plugin (stage E) replaces the seeded
// sessions; the tenant module and its checks stay the same.
// It connects to Neon as ledger_worker (APP_DATABASE_URL), never as the owner.

import { Client } from "@neondatabase/serverless";
import { Refused } from "../src/core/errors.js";
import { can } from "../src/core/roles.js";
import type { MembershipStore } from "../src/tenant/memberships.js";
import { resolveCaller, type Session } from "../src/tenant/module.js";

// The Durable Objects stay bound to this Worker (stage 2's data stays).
export { ConversationDO, CoordinatorDO } from "./stage2-worker.js";
// The Workflow stays bound too (the monthly-close instances).
export { MonthlyClose } from "./stage3-worker.js";

interface Env {
  APP_DATABASE_URL: string;
  DEMO_MODE?: string;
}

// Made-up demo sessions, one per seeded member. In production Better Auth issues them.
const SESSIONS: Record<string, Session> = {
  "demo-a-owner": { userId: "user-a-owner", companyId: "company-a" },
  "demo-a-viewer": { userId: "user-a-viewer", companyId: "company-a" },
  "demo-b-owner": { userId: "user-b-owner", companyId: "company-b" },
  "demo-b-viewer": { userId: "user-b-viewer", companyId: "company-b" },
};

/**
 * The seeded selector, fail-closed: it exists only when the deployment says it
 * is staging. Without DEMO_MODE=staging it refuses, even for a valid demo token,
 * so no open selector can work in production (Better Auth replaces it there).
 */
function demoSession(env: Env, token: string | null): Session | null {
  if (env.DEMO_MODE !== "staging") {
    throw new Refused("demo-disabled", "The seeded demo sessions exist only in staging; production uses Better Auth.");
  }
  return token ? (SESSIONS[token] ?? null) : null;
}

type Query = (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/**
 * One Neon transaction per request: begin, the tenant module resolves the
 * caller (and sets the company on this transaction), the handler runs, commit.
 */
async function withTenant<T>(
  env: Env,
  session: Session | null,
  handler: (caller: Awaited<ReturnType<typeof resolveCaller>>, query: Query) => Promise<T>,
): Promise<T> {
  const db = new Client({ connectionString: env.APP_DATABASE_URL });
  await db.connect();
  try {
    await db.query("begin");
    const query: Query = (text, params) => db.query(text, params);

    const memberships: MembershipStore = {
      async roleOf(userId, companyId) {
        // The company is the session's, so setting it before the check is safe,
        // and forced row-level security then shows only that company's membership.
        await query("select set_config('app.company_id', $1, true)", [companyId]);
        const { rows } = await query("select role from memberships where user_id = $1", [userId]);
        const role = rows[0]?.role;
        return role === "owner" || role === "reviewer" || role === "viewer" ? role : null;
      },
      async remove() {
        throw new Error("Removing members is not in the demo (Better Auth owns it).");
      },
    };

    const caller = await resolveCaller(session, memberships, {
      setCompany: async (companyId) => {
        await query("select set_config('app.company_id', $1, true)", [companyId]);
      },
    });

    const result = await handler(caller, query);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    await db.end();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;

    try {
      if (url.pathname === "/health") return Response.json({ status: "ok", stage: 4 });

      if (url.pathname === "/whoami" && request.method === "GET") {
        return await withTenant(env, demoSession(env, token), async (caller) =>
          Response.json({ userId: caller.userId, companyId: caller.companyId, role: caller.role }),
        );
      }

      if (url.pathname === "/rows" && request.method === "GET") {
        return await withTenant(env, demoSession(env, token), async (caller, query) => {
          // Any company in the query string is ignored: the tenant is the session's.
          const { rows } = await query("select id, company_id, body from app_rows order by id");
          return Response.json({ companyId: caller.companyId, rows });
        });
      }

      if (url.pathname === "/rows" && request.method === "POST") {
        const body = (await request.json()) as { body?: string; companyId?: string };
        return await withTenant(env, demoSession(env, token), async (caller, query) => {
          await query("insert into app_rows (company_id, body) values ($1, $2)", [caller.companyId, String(body.body ?? "")]);
          return Response.json({ wroteFor: caller.companyId, ignoredCompanyId: body.companyId ?? null });
        });
      }

      if (url.pathname === "/approve" && request.method === "POST") {
        return await withTenant(env, demoSession(env, token), async (caller) => {
          if (!can(caller.role, "approve_close")) {
            return Response.json({ error: "forbidden", role: caller.role }, { status: 403 });
          }
          return Response.json({ approved: true, by: caller.role });
        });
      }

      return new Response("not found", { status: 404 });
    } catch (error) {
      if (error instanceof Refused) {
        const status = error.code === "not-signed-in" || error.code === "not-a-member" ? 401 : 403;
        return Response.json({ error: error.code, message: error.message }, { status });
      }
      // Raw error text never leaves the Worker.
      return Response.json({ error: "exception", message: "Something went wrong." }, { status: 500 });
    }
  },
};
