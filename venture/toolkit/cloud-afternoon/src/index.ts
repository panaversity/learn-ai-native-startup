import { DurableObject } from "cloudflare:workers";
import { Client } from "pg";
import { readNotes, UnsafeRoleError } from "./notes.ts";

type Bindings = Env & { DATABASE_URL: string };

/** Why: one object per company. Its name decides whose counter it holds. */
export class Counter extends DurableObject {
  increment(): number {
    const next = (this.ctx.storage.kv.get<number>("count") ?? 0) + 1;
    this.ctx.storage.kv.put("count", next);
    return next;
  }
}

const COMPANY = /^[a-z0-9-]{1,40}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/hello") return Response.json({ hello: "CloseBook toolkit" });

    const company = url.pathname.match(/^\/count\/([^/]+)$/)?.[1];
    if (company) {
      if (!COMPANY.test(company)) return Response.json({ error: "bad company" }, { status: 400 });
      const counter = env.COUNTER.getByName(`company:${company}`);
      return Response.json({ company, count: await counter.increment() });
    }

    if (url.pathname === "/rows") {
      // TOOLKIT ONLY: anyone can send this header, so it proves nothing about who
      // is asking. From step 20 the company comes from the signed-in user.
      const companyId = request.headers.get("x-test-company");
      const db = new Client({ connectionString: env.DATABASE_URL });
      try {
        await db.connect();
        const askFor = url.searchParams.get("company") ?? undefined;
        return Response.json({ company: companyId, rows: await readNotes(db, companyId, askFor) });
      } catch (error) {
        // The message could hold connection details, so it goes to the log only.
        console.error("rows failed", error instanceof Error ? error.message : "unknown");
        if (error instanceof UnsafeRoleError) {
          return Response.json({ error: "refused: connect as app_worker" }, { status: 500 });
        }
        return Response.json({ error: "database unavailable" }, { status: 500 });
      } finally {
        await db.end().catch(() => undefined);
      }
    }

    return Response.json({ error: "not found" }, { status: 404 });
  },
} satisfies ExportedHandler<Bindings>;
