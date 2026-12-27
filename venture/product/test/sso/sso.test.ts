// Step 47: SSO per company. A provider admits only its own company, never
// another; a disabled provider admits nobody; an ambiguous domain is refused,
// not picked; listing is the owner's; registration cannot name another company.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { SsoService } from "../../src/sso/service.js";
import { memorySsoStore } from "../../src/sso/store.js";
import type { SsoProvider } from "../../src/sso/types.js";

const A = "company-a";
const B = "company-b";
const ownerA: Caller = { userId: "owner-a", companyId: A, role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: B, role: "owner" };
const viewerA: Caller = { userId: "viewer-a", companyId: A, role: "viewer" };

const issuerA = "https://idp.a.example/oidc";
const issuerB = "https://idp.b.example/oidc";
const domainA = "shopa.example";
const domainB = "shopb.example";

function provider(overrides: Partial<SsoProvider> & Pick<SsoProvider, "id" | "companyId" | "issuer" | "domains">): SsoProvider {
  return { kind: "oidc", status: "active", ...overrides };
}

function setup(seed: SsoProvider[] = []) {
  const store = memorySsoStore(seed);
  let n = 0;
  const service = new SsoService({ store, newId: () => `id-${++n}` });
  return { store, service };
}

describe("single sign-on per company", () => {
  it("registers a provider for the caller's own company and lists it to that owner", async () => {
    const { service } = setup();
    const created = await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    expect(created.companyId).toBe(A);
    expect(created.status).toBe("active");
    expect((await service.list(ownerA)).providers.map((row) => row.id)).toEqual([created.id]);
    expect((await service.list(ownerB)).providers).toEqual([]);
  });

  it("lists to the owner only, and registers for the owner only", async () => {
    const { service } = setup();
    await expect(service.list(viewerA)).rejects.toMatchObject({ code: "not-allowed" });
    await expect(service.register(viewerA, { kind: "oidc", issuer: issuerA, domains: [domainA] })).rejects.toMatchObject({ code: "not-allowed" });
  });

  it("a provider admits only its own company", async () => {
    const { service } = setup();
    const forA = await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    const forB = await service.register(ownerB, { kind: "saml", issuer: issuerB, domains: [domainB] });

    expect(await service.admit({ issuer: issuerA })).toEqual({ admitted: true, companyId: A, providerId: forA.id, reason: "issuer-match" });
    expect(await service.admit({ email: `person@${domainB}` })).toEqual({ admitted: true, companyId: B, providerId: forB.id, reason: "domain-match" });
  });

  it("a user from company A's provider can never join company B", async () => {
    const { service } = setup();
    await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    await service.register(ownerB, { kind: "oidc", issuer: issuerB, domains: [domainB] });

    // A's issuer with B's email domain: two companies match, so nobody is admitted.
    expect(await service.admit({ issuer: issuerA, email: `person@${domainB}` })).toEqual({ admitted: false, reason: "ambiguous" });
    // Naming a company in the sign-in input is refused, not obeyed.
    expect(await service.admit({ issuer: issuerA, companyId: B } as never)).toEqual({ admitted: false, reason: "invalid-input" });
    // And A's provider never answers with B.
    const admitted = await service.admit({ issuer: issuerA });
    expect(admitted).toMatchObject({ admitted: true, companyId: A });
  });

  it("a disabled provider refuses everybody, by issuer or by domain", async () => {
    const { service } = setup();
    const forA = await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    await service.setStatus(ownerA, forA.id, "disabled");

    expect(await service.admit({ issuer: issuerA })).toEqual({ admitted: false, reason: "provider-disabled" });
    expect(await service.admit({ email: `person@${domainA}` })).toEqual({ admitted: false, reason: "provider-disabled" });
  });

  it("refuses an ambiguous domain instead of picking a company", async () => {
    const shared = "shared.example";
    // Rows that already exist (a restored backup): two companies claim one domain.
    const { service } = setup([
      provider({ id: "a-1", companyId: A, issuer: issuerA, domains: [shared] }),
      provider({ id: "b-1", companyId: B, issuer: issuerB, domains: [shared] }),
    ]);
    expect(await service.admit({ email: `person@${shared}` })).toEqual({ admitted: false, reason: "ambiguous" });
  });

  it("refuses cross-company registration: the input cannot carry a company", async () => {
    const { service } = setup();
    await expect(
      service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA], companyId: B } as never),
    ).rejects.toMatchObject({ code: "invalid-input" });

    const created = await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    expect(created.companyId).toBe(A);
    expect((await service.list(ownerB)).providers).toEqual([]);
  });

  it("the same issuer or domain is claimed once, never by a second company", async () => {
    const { service } = setup();
    await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    await expect(service.register(ownerB, { kind: "saml", issuer: "https://other.example/saml", domains: [domainA] })).rejects.toMatchObject({
      code: "already-claimed",
    });
    await expect(service.register(ownerB, { kind: "oidc", issuer: issuerA, domains: [domainB] })).rejects.toMatchObject({ code: "already-claimed" });
  });

  it("changes the status of its own provider only", async () => {
    const { service } = setup();
    const forA = await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    await expect(service.setStatus(ownerB, forA.id, "disabled")).rejects.toMatchObject({ code: "not-found" });
    expect((await service.setStatus(ownerA, forA.id, "disabled")).status).toBe("disabled");
  });

  it("the admission result carries no personal data to audit", async () => {
    const { service } = setup();
    await service.register(ownerA, { kind: "oidc", issuer: issuerA, domains: [domainA] });
    const text = JSON.stringify(await service.admit({ email: `person@${domainA}` }));
    expect(text).not.toContain("person");
    expect(text).not.toContain(domainA);
  });
});
