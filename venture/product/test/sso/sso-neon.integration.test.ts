// Step 47 on the real Neon dev branch: the SSO tables' tenant wall, the exact-match
// sign-in lookup, and the unique claims. Assertions as ledger_worker; cleanup as
// owner (with the company set, because the tables force RLS). Skipped unless
// DATABASE_URL (owner) and TEST_DATABASE_URL or APP_DATABASE_URL (worker) are set.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@neondatabase/serverless";
import type { Caller } from "../../src/core/context.js";
import { neonSsoStore, type SsoSqlClient } from "../../src/sso/neon-store.js";
import { SsoService } from "../../src/sso/service.js";
import type { SsoProvider } from "../../src/sso/types.js";

const ownerUrl = process.env.DATABASE_URL;
const workerUrl = process.env.TEST_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const suite = ownerUrl && workerUrl ? describe : describe.skip;

const marker = Date.now();
const A = `step47-a-${marker}`;
const B = `step47-b-${marker}`;
const domainA = `a-${marker}.example`;
const domainB = `b-${marker}.example`;
const issuerA = `https://idp-a-${marker}.example/oidc`;
const issuerB = `https://idp-b-${marker}.example/oidc`;

function provider(overrides: Partial<SsoProvider> & Pick<SsoProvider, "id" | "companyId" | "issuer" | "domains">): SsoProvider {
  return { kind: "oidc", status: "active", ...overrides };
}

const ownerA: Caller = { userId: `step47-owner-a-${marker}`, companyId: A, role: "owner" };
const ownerB: Caller = { userId: `step47-owner-b-${marker}`, companyId: B, role: "owner" };

suite("SSO on Neon", () => {
  let owner: Client;
  let worker: Client;
  let store: ReturnType<typeof neonSsoStore>;
  let service: SsoService;

  async function asWorkerTransaction<T>(companyId: string, fn: () => Promise<T>): Promise<T> {
    await worker.query("begin");
    try {
      await worker.query("select set_config('app.company_id', $1, true)", [companyId]);
      const result = await fn();
      await worker.query("commit");
      return result;
    } catch (error) {
      await worker.query("rollback");
      throw error;
    }
  }

  // Cleanup runs as the owner; the company is set because the tables force RLS.
  async function cleanup(company: string): Promise<void> {
    await owner.query("begin");
    try {
      await owner.query("select set_config('app.company_id', $1, true)", [company]);
      await owner.query("delete from sso_provider_domains where company_id = $1", [company]);
      await owner.query("delete from sso_providers where company_id = $1", [company]);
      await owner.query("commit");
    } catch (error) {
      await owner.query("rollback");
      throw error;
    }
  }

  beforeAll(async () => {
    owner = new Client({ connectionString: ownerUrl });
    worker = new Client({ connectionString: workerUrl });
    await owner.connect();
    await worker.connect();

    const sql: SsoSqlClient = {
      async transaction(companyId, fn) {
        return asWorkerTransaction(companyId, () =>
          fn({ query: (text, params) => worker.query(text, params) as never }),
        );
      },
      async lookup(match, fn) {
        await worker.query("begin");
        try {
          if (match.issuer) await worker.query("select set_config('app.sso_issuer', $1, true)", [match.issuer]);
          if (match.domain) await worker.query("select set_config('app.sso_domain', $1, true)", [match.domain]);
          const result = await fn({ query: (text, params) => worker.query(text, params) as never });
          await worker.query("commit");
          return result;
        } catch (error) {
          await worker.query("rollback");
          throw error;
        }
      },
    };
    store = neonSsoStore(sql);
    service = new SsoService({ store });

    // Leftovers from an interrupted earlier run, only under this test's prefix.
    for (const company of [A, B]) await cleanup(company);
  });

  afterAll(async () => {
    if (!owner) return;
    for (const company of [A, B]) await cleanup(company).catch(() => {});
    await owner.end();
    await worker.end();
  });

  it("A cannot see B's providers, and reads its own only", async () => {
    const forA = provider({ id: `step47-pa-${marker}`, companyId: A, issuer: issuerA, domains: [domainA] });
    const forB = provider({ id: `step47-pb-${marker}`, companyId: B, issuer: issuerB, domains: [domainB] });
    await store.save(forA);
    await store.save(forB);

    expect((await store.forCompany(A)).map((row) => row.id)).toEqual([forA.id]);
    expect((await store.forCompany(B)).map((row) => row.id)).toEqual([forB.id]);
    expect(await store.byId(A, forB.id)).toBeNull();
    expect(await store.byId(B, forA.id)).toBeNull();
  }, 60_000);

  it("the sign-in lookup resolves the company from the exact issuer or domain, with no company set", async () => {
    const byIssuer = await store.byIssuer(issuerA);
    expect(byIssuer.map((row) => row.companyId)).toEqual([A]);
    expect(byIssuer[0]?.domains).toEqual([domainA]);

    const byDomain = await store.byDomain(domainA);
    expect(byDomain.map((row) => row.companyId)).toEqual([A]);

    expect(await store.byIssuer("https://nobody.example/oidc")).toEqual([]);
    expect(await store.byDomain("nobody.example")).toEqual([]);
  }, 60_000);

  it("a second company cannot claim A's domain or issuer", async () => {
    // Through the service: the lookup sees A's claim and refuses.
    await expect(
      service.register(ownerB, { kind: "saml", issuer: `https://other-${marker}.example/saml`, domains: [domainA] }),
    ).rejects.toMatchObject({ code: "already-claimed" });
    await expect(service.register(ownerB, { kind: "oidc", issuer: issuerA, domains: [`c-${marker}.example`] })).rejects.toMatchObject({
      code: "already-claimed",
    });

    // Through the table: the unique index refuses even rows the caller cannot see.
    await expect(
      store.save(provider({ id: `step47-race-${marker}`, companyId: B, issuer: `https://race-${marker}.example/oidc`, domains: [domainA] })),
    ).rejects.toThrow();
  }, 60_000);

  it("a provider registered by A's owner belongs to A and admits into A", async () => {
    const created = await service.register(ownerA, { kind: "oidc", issuer: `https://second-a-${marker}.example/oidc`, domains: [`second-a-${marker}.example`] });
    expect(created.companyId).toBe(A);
    expect((await service.admit({ issuer: created.issuer }))).toMatchObject({ admitted: true, companyId: A, providerId: created.id });

    // B's owner lists only B's rows.
    const forB = await service.list(ownerB);
    expect(forB.providers.every((row) => row.companyId === B)).toBe(true);
  }, 60_000);
});
