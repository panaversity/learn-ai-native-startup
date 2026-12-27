import { describe, expect, it } from "vitest";
import { handleRequest, type CounterNamespace, type Deps, type NoteRow, type TenantDb } from "../src/app.js";

/** A Durable Object stand-in: one named counter per object name. */
function memoryCounters(): CounterNamespace {
  const counts = new Map<string, number>();
  return {
    getByName(name: string) {
      return {
        async increment() {
          const next = (counts.get(name) ?? 0) + 1;
          counts.set(name, next);
          return next;
        },
      };
    },
  };
}

/**
 * A database stand-in that filters like the RLS policy: the session company is
 * the only company whose rows exist for the caller. It proves the route passes
 * the company correctly; it does NOT prove Postgres enforces the wall.
 */
function fakeTenantDb(all: NoteRow[]): TenantDb {
  return {
    async withCompany(companyId, fn) {
      const visible = companyId === null ? [] : all.filter((row) => row.company_id === companyId);
      return fn({
        async rows(filterCompanyId) {
          if (filterCompanyId === undefined) return visible;
          return visible.filter((row) => row.company_id === filterCompanyId);
        },
      });
    },
  };
}

const rows: NoteRow[] = [
  { company_id: "acme", body: "acme note 1" },
  { company_id: "acme", body: "acme note 2" },
  { company_id: "beta", body: "beta note 1" },
];

function deps(): Deps {
  return { counters: memoryCounters(), db: fakeTenantDb(rows) };
}

function get(path: string, headers: Record<string, string> = {}): Request {
  return new Request(`http://toolkit.test${path}`, { headers });
}

describe("/hello", () => {
  it("answers 200 with the toolkit's message", async () => {
    const response = await handleRequest(get("/hello"), deps());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "hello from ledger-desk-toolkit" });
  });
});

describe("/count/<company>", () => {
  it("counts up for one company", async () => {
    const d = deps();
    const first = await handleRequest(get("/count/acme"), d);
    const second = await handleRequest(get("/count/acme"), d);
    expect(await first.json()).toEqual({ company: "acme", count: 1 });
    expect(await second.json()).toEqual({ company: "acme", count: 2 });
  });

  it("keeps two companies' counters apart", async () => {
    const d = deps();
    await handleRequest(get("/count/acme"), d);
    const beta = await handleRequest(get("/count/beta"), d);
    expect(await beta.json()).toEqual({ company: "beta", count: 1 });
  });

  it("rejects a company that is not a safe object name", async () => {
    const response = await handleRequest(get("/count/acme%20x"), deps());
    expect(response.status).toBe(400);
  });
});

describe("/rows", () => {
  it("returns only the caller's company rows", async () => {
    const response = await handleRequest(get("/rows", { "x-company-id": "acme" }), deps());
    expect(response.status).toBe(200);
    const body = (await response.json()) as { rows: NoteRow[] };
    expect(body.rows.map((r) => r.body)).toEqual(["acme note 1", "acme note 2"]);
  });

  it("returns nothing when the caller asks for another company's rows", async () => {
    const response = await handleRequest(get("/rows?company_id=beta", { "x-company-id": "acme" }), deps());
    const body = (await response.json()) as { rows: NoteRow[] };
    expect(body.rows).toEqual([]);
  });

  it("returns nothing, not everything, when no company is set", async () => {
    const response = await handleRequest(get("/rows"), deps());
    const body = (await response.json()) as { rows: NoteRow[] };
    expect(body.rows).toEqual([]);
  });
});

describe("unknown routes", () => {
  it("answers 404", async () => {
    const response = await handleRequest(get("/nope"), deps());
    expect(response.status).toBe(404);
  });
});
