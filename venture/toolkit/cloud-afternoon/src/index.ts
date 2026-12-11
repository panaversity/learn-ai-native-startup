// Step 5 toolkit Worker: /hello, /count/<company>, /rows.
// TOOLKIT ONLY: /rows takes the company from a test header. From step 20 on, the
// company ALWAYS comes from the signed-in user, never from a header or input.
import { DurableObject } from "cloudflare:workers";
import { Client } from "@neondatabase/serverless";
import { cleanCompanyId, readRowsAs } from "./rows";

export interface Env {
  COUNTER: DurableObjectNamespace<CompanyCounter>;
  DATABASE_URL: string;
}

/** One object per company. The NAME ("company:<id>") decides whose counter it is. */
export class CompanyCounter extends DurableObject<Env> {
  async increment(): Promise<number> {
    const current = (await this.ctx.storage.get<number>("count")) ?? 0;
    const next = current + 1;
    await this.ctx.storage.put("count", next);
    return next;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/hello") {
      return Response.json({ hello: "Ledger Desk toolkit", note: "made-up data only" });
    }

    const countMatch = url.pathname.match(/^\/count\/([^/]+)$/);
    if (countMatch) {
      const company = cleanCompanyId(countMatch[1]);
      if (!company) return Response.json({ error: "bad company id" }, { status: 400 });
      // Same name -> same object -> same counter, anywhere in the world.
      const stub = env.COUNTER.get(env.COUNTER.idFromName(`company:${company}`));
      return Response.json({ company, count: await stub.increment() });
    }

    if (url.pathname === "/rows") {
      const company = cleanCompanyId(request.headers.get("x-test-company")); // toolkit only
      const askFor = cleanCompanyId(url.searchParams.get("company")) ?? undefined;
      // A new client per request: a Worker keeps nothing between requests.
      const client = new Client(env.DATABASE_URL);
      await client.connect();
      try {
        const rows = await readRowsAs(client, company, askFor);
        return Response.json({ actingAs: company, askedFor: askFor ?? null, rows });
      } finally {
        await client.end();
      }
    }

    return Response.json({ error: "not found", routes: ["/hello", "/count/<company>", "/rows"] }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
