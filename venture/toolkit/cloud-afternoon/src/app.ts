import { z } from "zod";

export interface NoteRow {
  company_id: string;
  body: string;
}

export interface TenantQuery {
  rows(filterCompanyId?: string): Promise<NoteRow[]>;
}

/**
 * The database as the routes see it: one transaction per call, the company set
 * once inside it. The real one is src/neon.ts; the tests use a fake.
 */
export interface TenantDb {
  withCompany<T>(companyId: string | null, fn: (query: TenantQuery) => Promise<T>): Promise<T>;
}

export interface CounterHandle {
  increment(): Promise<number>;
}

export interface CounterNamespace {
  getByName(name: string): CounterHandle;
}

export interface Deps {
  counters: CounterNamespace;
  db: TenantDb;
}

const companySchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/);

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export async function handleRequest(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== "GET") return json({ error: "method not allowed" }, 405);

  if (url.pathname === "/hello") {
    return json({ message: "hello from ledger-desk-toolkit" });
  }

  const countMatch = /^\/count\/([^/]+)$/.exec(url.pathname);
  if (countMatch) {
    // The object's name decides whose counter it is, so validate before naming.
    const company = companySchema.safeParse(decodeURIComponent(countMatch[1] ?? ""));
    if (!company.success) {
      return json({ error: "company must match ^[a-z0-9][a-z0-9-]{0,62}$" }, 400);
    }
    const count = await deps.counters.getByName(`company:${company.data}`).increment();
    return json({ company: company.data, count });
  }

  if (url.pathname === "/rows") {
    // Toolkit only: the company comes from a test header. From step 20 on it
    // always comes from the signed-in user, never from what the caller sends.
    const company = request.headers.get("x-company-id");
    const filter = url.searchParams.get("company_id") ?? undefined;
    const rows = await deps.db.withCompany(company, (query) => query.rows(filter));
    return json({ company, rows });
  }

  return json({ error: "not found" }, 404);
}
