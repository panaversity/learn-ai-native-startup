// Why: a company's identity provider speaks for that company's people, and must never open another company's books.
// Both providers here are made up, and answer inside the test.
import { env } from "cloudflare:workers";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import * as samlify from "samlify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { database } from "../../src/db.ts";
import { net } from "../../src/platform/webhooks.ts";
import { as, browser } from "../people.ts";
import { rows } from "../seed.ts";

const { TEST_IDP_KEY, TEST_IDP_CERT } = env as unknown as Record<string, string>;
const IDP = "https://login.idp-made-up.com";
const HOST = "https://closebook.test";
const keys = await generateKeyPair("RS256", { extractable: true });
const auth = (sql: string, params: unknown[] = []) => database(env.OWNER_URL).tx("", (q) => q(sql, params));

/** What the provider says about the person who signs in next. */
let says: Record<string, unknown> = {};
let asked: string[] = [];
beforeEach(() => {
  asked = [];
  const answer = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input instanceof Request ? input.url : input);
    asked.push(url);
    if (url === `${IDP}/.well-known/openid-configuration`) return Response.json({ issuer: IDP, authorization_endpoint: `${IDP}/authorize`, token_endpoint: `${IDP}/token`, jwks_uri: `${IDP}/keys` });
    if (url === `${IDP}/keys`) return Response.json({ keys: [{ ...(await exportJWK(keys.publicKey)), kid: "k", alg: "RS256", use: "sig" }] });
    if (url === `${IDP}/token`) return Response.json({ access_token: "a", token_type: "Bearer", expires_in: 300, id_token: await new SignJWT(says).setProtectedHeader({ alg: "RS256", kid: "k" }).setIssuer(IDP).setAudience((says.aud as string) ?? "our-client").setIssuedAt().setExpirationTime("5m").sign(keys.privateKey) });
    void init;
    return new Response("no", { status: 404 });
  };
  vi.spyOn(globalThis, "fetch").mockImplementation(answer as typeof fetch);
  vi.spyOn(net, "fetch").mockImplementation(answer);
});
afterEach(() => vi.restoreAllMocks());

const name = () => crypto.randomUUID().slice(0, 8);
async function company() {
  const [id, domain] = [`co-${name()}`, `firm-${name()}.example.com`];
  const olive = `olive-${id}`;
  await auth(`INSERT INTO auth."organization" (id, name, slug, currency, "createdAt") VALUES ($1, 'A made-up group', $1, 'USD', now())`, [id]);
  const owner = await as(id, olive);
  await auth(`INSERT INTO auth."member" (id, "organizationId", "userId", role, "createdAt") VALUES ($1, $2, $3, 'owner', now())`, [name(), id, olive]);
  return { id, domain, owner, olive };
}
const prove = (id: string) => auth(`UPDATE auth."ssoProvider" SET "domainVerified" = true WHERE "organizationId" = $1`, [id]);
async function withOidc() {
  const c = await company();
  expect((await c.owner.form("/sso", { do: "oidc", domain: c.domain, issuer: IDP, clientId: "our-client", clientSecret: "made-up-secret" })).headers.get("location")).toBe("/sso");
  await prove(c.id);
  return c;
}
const go = async (html: string) => new URL(/url=([^"]+)"/.exec(html)![1]!.replaceAll("&#38;", "&"));
/** Somebody types their address, and the provider says who they are. */
async function signIn(typed: string, claims: Record<string, unknown>, b = browser()) {
  const to = await go(await (await b.form("/sign-in", { email: typed, how: "company" })).text());
  says = { sub: name(), name: "Made-up Person", nonce: to.searchParams.get("nonce") ?? undefined, ...claims };
  const back = new URL(to.searchParams.get("redirect_uri")!);
  const done = await b.get(`${back.pathname}?code=c&state=${encodeURIComponent(to.searchParams.get("state")!)}`);
  return { b, to, done, me: await b.get("/api/v1/me") };
}
const members = (id: string) => rows<{ role: string; email: string }>(id, "SELECT role, email FROM members WHERE active AND role <> 'owner'");

describe("OpenID Connect", () => {
  it("lets a company's person into that company, as a viewer, and back in the next time", async () => {
    const a = await withOidc();
    const first = await signIn(`sam@${a.domain}`, { sub: "s1", email: `sam@${a.domain}` });
    expect(first.to.origin).toBe(IDP);
    expect(first.to.searchParams.get("code_challenge")).toBeTruthy();
    expect(await first.me.json()).toMatchObject({ company: "A made-up group", role: "viewer" });
    expect((await (await signIn(`sam@${a.domain}`, { sub: "s1", email: `sam@${a.domain}` })).me.json())).toMatchObject({ role: "viewer" });
    expect(await members(a.id)).toEqual([{ role: "viewer", email: `sam@${a.domain}` }]);
    expect((await rows<{ action: string }>(a.id, "SELECT action FROM access_log")).map((r) => r.action)).toEqual(expect.arrayContaining(["sso_on", "member_joined"]));
  });

  it("never lets it name somebody of another company, or of nobody's", async () => {
    const [a, b] = [await withOidc(), await withOidc()];
    for (const email of [`ann@${b.domain}`, `${b.olive}@example.com`, "stranger@example.org", `x@sub.${a.domain}`, `ann@${b.domain}@${a.domain}x`]) {
      const { done, me } = await signIn(`x@${a.domain}`, { email, email_verified: true });
      expect(done.headers.get("location"), email).toContain("sso=failed");
      expect(me.status, email).toBe(401);
      expect(await auth(`SELECT 1 FROM auth."user" u JOIN auth."account" a ON a."userId" = u.id WHERE u.email = $1`, [email]), email).toEqual([]);
    }
    expect(await members(a.id)).toEqual([]);
    expect(await members(b.id)).toEqual([]);
  });

  it("a person who is in another company too can't be signed in by either provider", async () => {
    const [a, other] = [await withOidc(), await company()];
    const email = `sam@${a.domain}`;
    await signIn(email, { sub: "s2", email });
    const [sam] = await auth(`SELECT id FROM auth."user" WHERE email = $1`, [email]);
    await auth(`INSERT INTO auth."member" (id, "organizationId", "userId", role, "createdAt") VALUES ($1, $2, $3, 'reviewer', now())`, [name(), other.id, sam!.id]);
    // The same account, also when the provider now gives it another address.
    for (const now of [email, `new@${a.domain}`]) expect((await signIn(email, { sub: "s2", email: now })).me.status).toBe(401);
  });

  it("does nothing before the domain is proven, and a claimed domain doesn't lock out its owner", async () => {
    const [thief, a] = [await company(), await company()];
    const form = { do: "oidc", domain: a.domain, issuer: IDP, clientId: "our-client", clientSecret: "x" };
    await thief.owner.form("/sso", form);
    const page = await (await thief.owner.get("/sso")).text();
    expect(page).toMatch(/_closebook-[\w-]{36}\./);
    expect((await browser().form("/sign-in", { email: `sam@${a.domain}`, how: "company" })).status).toBe(400);
    await a.owner.form("/sso", form);
    await prove(a.id);
    expect(await (await signIn(`sam@${a.domain}`, { email: `sam@${a.domain}` })).me.json()).toMatchObject({ role: "viewer" });
    await expect(prove(thief.id)).rejects.toThrow(/one_domain/);
    expect(await members(thief.id)).toEqual([]);
  });

  it("refuses an answer for another client, a state that was used, and one from another browser", async () => {
    const a = await withOidc();
    const email = `sam@${a.domain}`;
    expect((await signIn(email, { email, aud: "somebody-else" })).me.status).toBe(401);
    const { b, to } = await signIn(email, { email });
    const again = `/api/auth/sso/callback/${to.searchParams.get("redirect_uri")!.split("/").at(-1)}?code=c&state=${to.searchParams.get("state")}`;
    expect((await (await browser().get(again)).headers.get("location"))).not.toBe(`${HOST}/`);
    expect((await b.get(again)).headers.get("location")).not.toBe(`${HOST}/`);
  });

  it.each(["http://login.idp-made-up.com", "https://127.0.0.1", "https://localhost", "https://login.idp-made-up.com:8443", "https://metadata.internal"])("never reads a provider at %s", async (issuer) => {
    const c = await company();
    expect((await c.owner.form("/sso", { do: "oidc", domain: c.domain, issuer, clientId: "x", clientSecret: "x" })).status).toBe(400);
    expect(asked).toEqual([]);
  });

  it("only an owner sets it up, sees it or ends it, and only their own", async () => {
    const [a, b] = [await withOidc(), await company()];
    const { b: viewer } = await signIn(`sam@${a.domain}`, { email: `sam@${a.domain}` });
    expect((await viewer.get("/sso")).status).toBe(403);
    expect((await viewer.form("/sso", { do: "off" })).status).toBe(403);
    expect(await (await b.owner.get("/sso")).text()).not.toContain(a.domain);
    await b.owner.form("/sso", { do: "off" });
    expect(await auth(`SELECT 1 FROM auth."ssoProvider" WHERE "organizationId" = $1`, [a.id])).toHaveLength(1);
    expect(await (await a.owner.get("/sso")).text()).not.toContain("made-up-secret");
    await a.owner.form("/sso", { do: "off" });
    expect((await browser().form("/sign-in", { email: `sam@${a.domain}`, how: "company" })).status).toBe(400);
    for (const path of ["register", "delete-provider", "providers", "verify-domain", "saml2/sp/metadata"]) expect((await a.owner.post(`/api/auth/sso/${path}`, {})).status, path).toBe(404);
  });
});

describe("SAML", () => {
  const AUDIENCE = `${HOST}/sso`;
  const pem = TEST_IDP_CERT!.replace(/-----[^-]+-----|\s/g, "");
  const metadata = `<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" entityID="${IDP}/saml"><IDPSSODescriptor WantAuthnRequestsSigned="false" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${pem}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></KeyDescriptor><NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</NameIDFormat><SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="${IDP}/saml/sso"/></IDPSSODescriptor></EntityDescriptor>`;
  async function withSaml() {
    const c = await company();
    const out = await c.owner.form("/sso", { do: "saml", domain: c.domain, metadata });
    expect(out.headers.get("location"), await out.clone().text()).toBe("/sso");
    await prove(c.id);
    const [p] = await auth(`SELECT "providerId" AS id FROM auth."ssoProvider" WHERE "organizationId" = $1`, [c.id]);
    return { ...c, acs: `${HOST}/api/auth/sso/saml2/sp/acs/${p!.id}` };
  }
  const template = `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="{ID}" Version="2.0" IssueInstant="{Now}" Destination="{Acs}" InResponseTo="{Request}"><saml:Issuer>${IDP}/saml</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status><saml:Assertion ID="{AssertionID}" Version="2.0" IssueInstant="{Now}"><saml:Issuer>${IDP}/saml</saml:Issuer><saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">{Email}</saml:NameID><saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData NotOnOrAfter="{Later}" Recipient="{Acs}" InResponseTo="{Request}"/></saml:SubjectConfirmation></saml:Subject><saml:Conditions NotBefore="{Now}" NotOnOrAfter="{Later}"><saml:AudienceRestriction><saml:Audience>{Audience}</saml:Audience></saml:AudienceRestriction></saml:Conditions><saml:AuthnStatement AuthnInstant="{Now}"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:Password</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement><saml:AttributeStatement><saml:Attribute Name="email"><saml:AttributeValue>{Email}</saml:AttributeValue></saml:Attribute></saml:AttributeStatement></saml:Assertion></samlp:Response>`;
  /** The provider's answer, signed. `after` changes it on the way. */
  async function answer(c: { acs: string; domain: string }, email: string, { audience = AUDIENCE, late = 5, after = (x: string) => x } = {}) {
    const b = browser();
    const to = await go(await (await b.form("/sign-in", { email: `x@${c.domain}`, how: "company" })).text());
    const raw = Buffer.from(to.searchParams.get("SAMLRequest")!, "base64");
    const xml = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    const at = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
    const values: Record<string, string> = { ID: `_${name()}`, AssertionID: `_a${name()}`, Now: at(late - 5), Later: at(late), Acs: c.acs, Request: /\bID="([^"]+)"/.exec(xml)![1]!, Email: email, Audience: audience };
    const signed = samlify.SamlLib.constructSAMLSignature({
      rawSamlMessage: template.replace(/\{(\w+)\}/g, (_, k: string) => values[k]!), referenceTagXPath: "/*[local-name(.)='Response']/*[local-name(.)='Assertion']",
      privateKey: TEST_IDP_KEY!, signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256", signingCert: pem, isBase64Output: false,
      signatureConfig: { prefix: "ds", location: { reference: "/*[local-name(.)='Response']/*[local-name(.)='Assertion']/*[local-name(.)='Issuer']", action: "after" } },
    });
    const fields = { SAMLResponse: Buffer.from(after(signed)).toString("base64"), RelayState: to.searchParams.get("RelayState") ?? "" };
    const done = await b.form(new URL(c.acs).pathname, fields, { origin: IDP });
    return { b, fields, done, me: await b.get("/api/v1/me") };
  }

  it("lets a company's person in, once for each answer", async () => {
    const a = await withSaml();
    const { b, fields, me, done } = await answer(a, `sam@${a.domain}`);
    expect(done.headers.get("location"), await done.text()).toBe(`${HOST}/`);
    expect(await me.json()).toMatchObject({ company: "A made-up group", role: "viewer" });
    const second = browser();
    await second.form(new URL(a.acs).pathname, fields, { origin: IDP });
    expect((await second.get("/api/v1/me")).status).toBe(401);
    void b;
  });

  it.each<[string, Parameters<typeof answer>[2]]>([
    ["changed on the way", { after: (x) => x.replaceAll("sam@", "eve@") }],
    ["without its signature", { after: (x) => x.replace(/<ds:Signature[\s\S]*<\/ds:Signature>/, "") }],
    ["for another service", { audience: "https://elsewhere.example" }],
    ["too old", { late: -30 }],
  ])("refuses an answer that is %s", async (_, how) => {
    const a = await withSaml();
    expect((await answer(a, `sam@${a.domain}`, how)).me.status).toBe(401);
    expect(await members(a.id)).toEqual([]);
  });

  it("never lets it name another company's person, or open another company with its answer", async () => {
    const [a, b] = [await withSaml(), await withSaml()];
    expect((await answer(a, `sam@${b.domain}`)).me.status).toBe(401);
    expect((await answer(a, `${b.olive}@example.com`)).me.status).toBe(401);
    const { fields } = await answer(a, `sam@${a.domain}`);
    const x = browser();
    await x.form(new URL(b.acs).pathname, fields, { origin: IDP });
    expect((await x.get("/api/v1/me")).status).toBe(401);
    expect(await members(b.id)).toEqual([]);
  });
});
