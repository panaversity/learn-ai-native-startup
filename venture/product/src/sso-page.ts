// Why: where an owner of a larger company connects its own identity provider. Its people then join this company, as
// viewers, and no other. Nothing works before the company has shown in its DNS that the email domain is its own.
import { z } from "zod";
import { callAuth, mcpUrl, withAuth } from "./auth.ts";
import { openDoor } from "./doors.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "./html.ts";
import { logFailure } from "./log.ts";
import { badAddress, net } from "./platform/webhooks.ts";
import { may } from "./roles.ts";
import { visitorOf } from "./tenant.ts";

export type Provider = { id: string; providerId: string; organizationId: string; domain: string; domainVerified: boolean | null; oidcConfig: string | null; samlConfig: string | null };
const Domain = z.string().trim().toLowerCase().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/).max(200);
const Discovered = z.object({ issuer: z.string(), authorization_endpoint: z.string(), token_endpoint: z.string(), jwks_uri: z.string(), token_endpoint_auth_methods_supported: z.array(z.string()).optional() });
const providerOf = (env: Env, companyId: string) => withAuth(env, async (auth) => (await auth.$context).adapter.findOne<Provider>({ model: "ssoProvider", where: [{ field: "organizationId", value: companyId }] }));

/** The company that has shown this email domain to be its own, or null. */
export const providerFor = (env: Env, email: string) => withAuth(env, async (auth) => (await auth.$context).adapter.findOne<Provider>({
  model: "ssoProvider", where: [{ field: "domain", value: email.slice(email.lastIndexOf("@") + 1) }, { field: "domainVerified", value: true }],
}));

const back = '<p><a href="/sso">Back</a> · <a href="/">Home</a></p>';
const sorry = (why: string, status = 400) => page(status, "Nothing was changed", `<p>${escape(why)}</p>${back}`);
const form = (act: string, inside: string, button: string) => `<form method="post"><input type="hidden" name="do" value="${act}">${inside}<button>${button}</button></form>`;
const addresses = (env: Env, id: string) => ({ oidc: `${env.BASE_URL}/api/auth/sso/callback/${id}`, saml: `${env.BASE_URL}/api/auth/sso/saml2/sp/acs/${id}` });

/** Reads the provider's own description, at public https addresses only, and never follows a redirect. */
async function discover(env: Env, issuer: string) {
  const url = `${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
  if (badAddress(url, env.BASE_URL)) return null;
  try {
    const answer = await net.fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5_000) });
    if (!answer.ok) return null;
    const found = Discovered.parse(await answer.json());
    const all = [found.authorization_endpoint, found.token_endpoint, found.jwks_uri];
    return found.issuer === issuer && all.every((u) => !badAddress(u, env.BASE_URL)) ? found : null;
  } catch (error) {
    logFailure("an identity provider couldn't be read", error);
    return null;
  }
}

/** Where the provider's own description sends people, by redirect. The library reads the rest, and checks each answer with the key in it. */
const signInAddress = (xml: string) => [...xml.matchAll(/<(?:\w+:)?SingleSignOnService\b[^>]*>/g)].map(([tag]) => tag).find((t) => t.includes("bindings:HTTP-Redirect"))?.match(/\bLocation="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&") ?? null;

export async function ssoPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return sorry("This came from another site.", 403);
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/sso");
  if (visitor.kind !== "member") return page(403, "Sign-in with your company", '<p>Open a shop first.</p><p><a href="/">Home</a></p>');
  const { caller, role } = visitor.tenant;
  const { companyId } = caller;
  if (!may(role, "manage_sso")) {
    await openDoor(env).refuse(caller, "manage_sso", "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "Sign-in with your company", '<p>Only an owner can do this.</p><p><a href="/">Home</a></p>');
  }
  const now = await providerOf(env, companyId);
  if (request.method === "GET") return now ? connected(env, request, now) : page(200, "Sign-in with your company", `
<p>Your people sign in with your own identity provider, by OpenID Connect or SAML. They join this shop as viewers. You give them more on the home page.</p>
<h2>OpenID Connect</h2>${form("oidc", `<label>Email domain, such as example.com <input name="domain" required></label><label>Issuer, starting with https:// <input name="issuer" type="url" required></label><label>Client ID <input name="clientId" maxlength="300" required></label><label>Client secret <input name="clientSecret" type="password" maxlength="1000" autocomplete="off" required></label>`, "Connect")}
<h2>SAML</h2>${form("saml", '<label>Email domain <input name="domain" required></label><label>Your provider\'s metadata, as XML <textarea name="metadata" rows="6" maxlength="100000" required></textarea></label>', "Connect")}<p><a href="/">Home</a></p>`);

  const sent = Object.fromEntries([...(await request.formData())].map(([k, v]) => [k, String(v)]));
  if (sent.do === "off") {
    if (now) await callAuth(env, request, "/sso/delete-provider", { providerId: now.providerId });
    return goTo("/sso");
  }
  if (sent.do === "verify" && now) {
    const out = await callAuth(env, request, "/sso/verify-domain", { providerId: now.providerId });
    return out.ok ? goTo("/sso") : sorry("We don't see that record yet. It can take an hour to show. If it is there, another company may have shown this domain to be theirs.", 409);
  }
  if (now) return sorry("A provider is connected. End it first.", 409);
  const domain = Domain.safeParse(sent.domain);
  if (!domain.success) return sorry("Give your email domain, such as example.com.");
  const base = { providerId: crypto.randomUUID(), domain: domain.data, organizationId: companyId };
  const made = await (async () => {
    const entryPoint = sent.do === "saml" ? signInAddress(sent.metadata ?? "") : null;
    if (sent.do === "saml") return !entryPoint || badAddress(entryPoint, env.BASE_URL) ? null : callAuth(env, request, "/sso/register", { ...base, issuer: mcpUrl(env).replace(/mcp$/, "sso"), samlConfig: {
      entryPoint, callbackUrl: env.BASE_URL, wantAssertionsSigned: true, idpMetadata: { metadata: sent.metadata ?? "" }, mapping: { email: "email", name: "displayName" } } });
    if (sent.do !== "oidc") return null;
    const issuer = sent.issuer ?? "";
    const found = await discover(env, issuer);
    if (!found) return null;
    const methods = found.token_endpoint_auth_methods_supported;
    return callAuth(env, request, "/sso/register", { ...base, issuer, oidcConfig: {
      clientId: sent.clientId ?? "", clientSecret: sent.clientSecret ?? "", skipDiscovery: true, pkce: true, scopes: ["openid", "email", "profile"],
      authorizationEndpoint: found.authorization_endpoint, tokenEndpoint: found.token_endpoint, jwksEndpoint: found.jwks_uri,
      tokenEndpointAuthentication: methods && !methods.includes("client_secret_basic") ? "client_secret_post" : "client_secret_basic" } });
  })();
  return made?.ok ? goTo("/sso") : sorry("We couldn't read your provider's description. Check the address, or the whole metadata file.");
}

async function connected(env: Env, request: Request, p: Provider): Promise<Response> {
  const kind = p.oidcConfig ? "OpenID Connect" : "SAML";
  const at = addresses(env, p.providerId);
  const theirs = p.oidcConfig ? `<p>Give your provider this redirect address: <code>${escape(at.oidc)}</code></p>`
    : `<p>Give your provider this reply address: <code>${escape(at.saml)}</code>, and this audience: <code>${escape(`${env.BASE_URL}/sso`)}</code>. It must sign the assertion, and send the address as <code>email</code>.</p>`;
  let proof = `<p><strong>Working</strong> for addresses that end in @${escape(p.domain)}.</p>`;
  if (!p.domainVerified) {
    const out = await callAuth(env, request, "/sso/request-domain-verification", { providerId: p.providerId });
    const { domainVerificationToken: token } = out.ok ? ((await out.json()) as { domainVerificationToken?: string }) : {};
    proof = token ? `<h2>Show that ${escape(p.domain)} is yours</h2><p>Add this TXT record to your DNS. Nobody can sign in this way before.</p><p>Name: <code>_closebook-${escape(p.providerId)}.${escape(p.domain)}</code></p><p>Value: <code>${escape(token)}</code></p>${form("verify", "", "I have added it")}`
      : "<p>We can't make a record for you now. Please try again.</p>";
  }
  return page(200, "Sign-in with your company", `<p>${kind}, for ${escape(p.domain)}.</p>${theirs}${proof}
<p>Codes by email still work. Somebody you take out of your provider can't sign in again this way, and an open session lasts up to seven days. So remove them on the home page too.</p>${form("off", "", "End this")}<p><a href="/">Home</a></p>`);
}
