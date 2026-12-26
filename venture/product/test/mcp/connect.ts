// Why: an AI app for the tests. It signs a person in as Claude or ChatGPT does, then speaks MCP.
import { env, exports } from "cloudflare:workers";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { withAuth } from "../../src/auth.ts";
import { as } from "../people.ts";

export const HOST = "https://closebook.test";
export const MCP = `${HOST}/mcp`;
export const CALLBACK = "https://ai-app.example/callback";
const base64url = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes as Uint8Array).toString("base64url");
const field = (html: string, name: string) => new RegExp(`name="${name}" value="([^"]*)"`).exec(html)?.[1]?.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
export const onwardTo = (html: string) => /content="0;url=([^"]*)"/.exec(html)?.[1]?.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

type Person = Awaited<ReturnType<typeof as>>;

/** Registers a new AI app, and sends the person's browser to ask for access. */
export async function askAccess(person: Person, name = "Made-up AI app") {
  const registered = await person.post("/api/auth/oauth2/register", { client_name: name, redirect_uris: [CALLBACK], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] });
  const { client_id: clientId } = (await registered.json()) as { client_id: string };
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const query = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, scope: "closebook offline_access", state: "s1", resource: MCP, code_challenge: challenge, code_challenge_method: "S256" });
  const asked = await person.get(`/api/auth/oauth2/authorize?${query}`, { accept: "text/html" });
  const page = asked.headers.get("location") ?? "";
  return { clientId, verifier, page: page.replace(HOST, "") };
}

/** Presses a button on the consent page. */
export async function decide(person: Person, page: string, decision: "allow" | "deny", over: Record<string, string> = {}) {
  const html = await (await person.get(page)).text();
  const answer = await person.form("/connect", { oauth_query: field(html, "oauth_query") ?? "", shop: field(html, "shop") ?? "", decision, ...over });
  return { html, answer, to: onwardTo(await answer.clone().text()) };
}

export async function token(body: Record<string, string>) {
  const response = await exports.default.fetch(`${HOST}/api/auth/oauth2/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "cf-connecting-ip": `10.9.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}` }, body: new URLSearchParams({ resource: MCP, ...body }) });
  return { status: response.status, json: (await response.json()) as { access_token: string; refresh_token: string } };
}

/** The whole sign-in, from nothing to a token. Rae, the accountant, also lets the app sign for her, unless a test says no. */
export async function authorize(companyId: string, memberId: string, { signs = memberId === "rae" } = {}) {
  const person = await as(companyId, memberId);
  const { clientId, verifier, page } = await askAccess(person);
  const { to } = await decide(person, page, "allow", signs ? { signs: "yes" } : {});
  const code = new URL(to!).searchParams.get("code")!;
  const { json } = await token({ grant_type: "authorization_code", client_id: clientId, code, redirect_uri: CALLBACK, code_verifier: verifier });
  return { person, clientId, access: json.access_token, refresh: json.refresh_token };
}

export async function clientWith(access: string) {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(MCP), { fetch: (url, init) => exports.default.fetch(new Request(url as string, init as RequestInit)), requestInit: { headers: { authorization: `Bearer ${access}`, host: "closebook.test" } } }));
  return client;
}

/** One member's AI app, connected to their shop. */
export async function connect(companyId: string, memberId: string, o: { signs?: boolean } = {}) {
  const { access, ...rest } = await authorize(companyId, memberId, o);
  const client = await clientWith(access);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const out = await client.callTool({ name, arguments: args });
    const content = out.content as { type: string; text: string }[];
    return { isError: out.isError === true, summary: content[0]!.text, text: content.map((c) => c.text).join("\n"), data: out.structuredContent as Record<string, any> };
  };
  return { ...rest, access, client, call };
}

/** A token signed with our own key, for the cases a real sign-in never gives. */
export const signed = (payload: Record<string, unknown>) => withAuth(env, async (auth) => (await auth.api.signJWT({ body: { payload } })).token);
