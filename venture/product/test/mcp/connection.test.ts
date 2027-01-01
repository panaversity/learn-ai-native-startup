// Why: how an AI app gets in, and every way it should be kept out.
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { database } from "../../src/db.ts";
import { as, browser } from "../people.ts";
import { demoShop, seed } from "../seed.ts";
import { askAccess, authorize, clientWith, decide, HOST, MCP, onwardTo, signed, token } from "./connect.ts";

const raw = (access?: string, headers: Record<string, string> = {}) =>
  exports.default.fetch(MCP, { method: "POST", headers: { host: "closebook.test", "content-type": "application/json", accept: "application/json, text/event-stream", ...(access && { authorization: `Bearer ${access}` }), ...headers }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) });

describe("finding the sign-in", () => {
  it("a call without a token is told where to sign in", async () => {
    const refused = await raw();
    expect(refused.status).toBe(401);
    const where = /resource_metadata="([^"]+)"/.exec(refused.headers.get("www-authenticate") ?? "")?.[1];
    const resource = (await (await exports.default.fetch(where!)).json()) as { resource: string; authorization_servers: string[] };
    expect(resource).toMatchObject({ resource: MCP });
    const issuer = new URL(resource.authorization_servers[0]!);
    const server = (await (await exports.default.fetch(`${issuer.origin}/.well-known/oauth-authorization-server${issuer.pathname}`)).json()) as Record<string, unknown>;
    expect(server).toMatchObject({ issuer: issuer.href, code_challenge_methods_supported: ["S256"] });
    expect(server.registration_endpoint).toBeTruthy();
    // Fetching an address that a stranger names needs a guarded network call, which a Worker can't make. So we don't offer it.
    expect(server.client_id_metadata_document_supported).not.toBe(true);
  });

  it("only the addresses an AI app needs are open", async () => {
    const olive = await as((await seed(demoShop())).companyId, "olive");
    for (const path of ["/oauth2/get-clients", "/oauth2/get-consents", "/get-session", "/token", "/organization/list"]) expect((await olive.get(`/api/auth${path}`)).status, path).toBe(404);
    expect((await olive.post("/api/auth/oauth2/consent", { accept: true })).status).toBe(404); // only through our page
  });
});

describe("a person connects their AI app", () => {
  it("hears before they allow it which company gets what it reads, and the same for WhatsApp", async () => {
    const shop = await seed(demoShop());
    const olive = await as(shop.companyId, "olive");
    const { page } = await askAccess(olive);
    const text = await (await olive.get(page)).text();
    expect(text).toMatch(/OpenAI for ChatGPT, Anthropic for Claude/);
    expect(text.indexOf("OpenAI")).toBeLessThan(text.indexOf('value="allow"'));
    expect(await (await olive.get("/")).text()).toMatch(/Meta, which runs WhatsApp/);
  });
  it("signs in, sees who asks for which shop, allows it, and the app gets in", async () => {
    const shop = await seed(demoShop());
    const olive = await as(shop.companyId, "olive");
    const { page } = await askAccess(olive, "<b>Helper</b>");
    const { html } = await decide(olive, page, "deny");
    expect(html).toContain("Made-up shop");
    expect(html).toContain("ai-app.example");
    expect(html).not.toContain("<b>Helper</b>");
    const { access } = await authorize(shop.companyId, "olive");
    expect((await (await clientWith(access)).listTools()).tools.length).toBeGreaterThan(5);
  });

  it("someone who isn't signed in signs in first, and comes back to the same question", async () => {
    const { page } = await askAccess(browser());
    expect(page).toMatch(/^\/sign-in\?/);
    const form = await (await browser().get(page)).text();
    expect(form).toContain('name="next"');
    expect(form).toContain("oauth2/authorize");
  });

  it("no means no", async () => {
    const olive = await as((await seed(demoShop())).companyId, "olive");
    const { page } = await askAccess(olive);
    const { to } = await decide(olive, page, "deny");
    expect(new URL(to!).searchParams.get("error")).toBe("access_denied");
  });

  it("the page can't be answered from another site, with a changed question, or for a shop that isn't the one shown", async () => {
    const olive = await as((await seed(demoShop())).companyId, "olive");
    const { page } = await askAccess(olive);
    const oauth_query = page.split("?")[1]!;
    expect((await olive.form("/connect", { oauth_query, decision: "allow" }, { origin: "https://evil.example" })).status).toBe(403);
    expect(onwardTo((await decide(olive, page, "allow", { oauth_query: oauth_query.replace("ai-app.example", "evil.example") })).html)).toBeUndefined();
    for (const over of [{ oauth_query: oauth_query.replace("ai-app.example", "evil.example") }, { shop: "another" }] as Record<string, string>[]) expect((await decide(olive, page, "allow", over)).to).toBeUndefined();
  });

  it("a new token comes from the refresh token, for the same shop", async () => {
    const shop = await seed(demoShop());
    const { clientId, refresh } = await authorize(shop.companyId, "olive");
    const { status, json } = await token({ grant_type: "refresh_token", client_id: clientId, refresh_token: refresh });
    expect(status).toBe(200);
    expect((await raw(json.access_token)).status).toBe(200);
  });
});

describe("who is kept out", () => {
  it("an expired token, one for another server, one from another issuer, and one we didn't sign", async () => {
    const shop = await seed(demoShop());
    const { access, clientId } = await authorize(shop.companyId, "olive");
    const claims = JSON.parse(Buffer.from(access.split(".")[1]!, "base64url").toString()) as Record<string, unknown>;
    const now = Math.floor(Date.now() / 1000);
    const good = { ...claims, azp: clientId, iat: now, exp: now + 60 };
    expect((await raw(await signed(good))).status).toBe(200); // so the ones below fail for their one difference
    for (const change of [{ iat: now - 120, exp: now - 60 }, { aud: "https://other.example/mcp" }, { iss: "https://other.example" }, { scope: "offline_access" }]) {
      expect((await raw(await signed({ ...good, ...change }))).status, JSON.stringify(change)).toBeGreaterThanOrEqual(401);
    }
    expect((await raw(`${access.slice(0, -4)}AAAA`)).status).toBe(401);
  });

  it("a token whose company was changed to one the person isn't in", async () => {
    const [a, b] = [await seed(demoShop()), await seed(demoShop())];
    await database(env.OWNER_URL).tx(b.companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'olive'"));
    const { access, clientId } = await authorize(a.companyId, "olive");
    const claims = JSON.parse(Buffer.from(access.split(".")[1]!, "base64url").toString()) as Record<string, unknown>;
    const other = Object.fromEntries(Object.entries({ ...claims, azp: clientId }).map(([k, v]) => [k, v === a.companyId ? b.companyId : v]));
    expect((await raw(await signed(other))).status).toBe(401); // they never allowed this app there
  });

  it("a removed member, on the next call", async () => {
    const shop = await seed(demoShop());
    const { access } = await authorize(shop.companyId, "olive");
    expect((await raw(access)).status).toBe(200);
    await database(env.OWNER_URL).tx(shop.companyId, (q) => q("UPDATE members SET active = false WHERE member_id = 'olive'"));
    expect((await raw(access)).status).toBe(403);
  });

  it("an app the person disconnected, at once and for good", async () => {
    const shop = await seed(demoShop());
    const { person, clientId, access, refresh } = await authorize(shop.companyId, "olive");
    expect(await (await person.get("/")).text()).toContain("Made-up AI app");
    expect((await person.form("/disconnect", { clientId })).status).toBe(303);
    expect((await raw(access)).status).toBe(401);
    expect((await token({ grant_type: "refresh_token", client_id: clientId, refresh_token: refresh })).status).toBe(400);
  });

  it("a web page that calls the server from a browser", async () => {
    const { access } = await authorize((await seed(demoShop())).companyId, "olive");
    expect((await raw(access, { origin: "https://evil.example" })).status).toBe(403);
    expect((await raw(access, { origin: HOST })).status).toBe(200);
  });
});
