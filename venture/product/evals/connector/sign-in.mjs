// Why: a token for the connector lives fifteen minutes, so it can't be a stored secret. A made-up person's browser
// session can: this connects an app with it, as Claude or ChatGPT would, and takes the app away again at the end.
import { createHash, randomBytes } from "node:crypto";

const CALLBACK = "https://eval.closebook.example/callback"; // never opened: we read the code from the answer
const field = (html, name) => new RegExp(`name="${name}" value="([^"]*)"`).exec(html)?.[1]?.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))) ?? "";

let app;
const register = async (go) => (await (await go("/api/auth/oauth2/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "CloseBook's own evals", redirect_uris: [CALLBACK], token_endpoint_auth_method: "none", grant_types: ["authorization_code"], response_types: ["code"] }) })).json()).client_id;

export async function connect(base, cookie) {
  const origin = new URL(base).origin;
  const go = async (path, init = {}) => {
    const r = await fetch(new URL(path, base), { redirect: "manual", ...init, headers: { cookie, origin, accept: "text/html", ...init.headers } });
    if (r.status === 429) throw new Error(`${path.split("?")[0]}: too many tries. Wait a minute`);
    if (r.status >= 400) throw new Error(`${path.split("?")[0]} answered ${r.status}. Has the made-up person's session ended? Sign in again and store the new one`);
    return r;
  };
  const form = (o) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o) });
  const clientId = await (app ??= register(go)); // one for the whole run: new ones are limited
  const verifier = randomBytes(32).toString("base64url");
  const resource = `${origin}/mcp`;
  const ask = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, scope: "closebook", state: "s", resource, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" });
  const asked = await go(`/api/auth/oauth2/authorize?${ask}`);
  // A browser gets a redirect. Node's fetch says that it is a script, and then the address comes as JSON.
  const page = asked.headers.get("location") ?? (await asked.json()).url;
  const html = await (await go(page.replace(origin, ""))).text();
  // No box is ticked for signing: this app may never sign a month.
  const answer = await (await go("/connect", form({ oauth_query: field(html, "oauth_query"), shop: field(html, "shop"), decision: "allow" }))).text();
  const onward = /content="0;url=([^"]*)"/.exec(answer)?.[1]?.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
  const code = onward && new URL(onward).searchParams.get("code");
  if (!code) throw new Error("The connector gave no code. Has the made-up person's session ended?");
  const { access_token: token } = await (await go("/api/auth/oauth2/token", form({ grant_type: "authorization_code", client_id: clientId, code, redirect_uri: CALLBACK, code_verifier: verifier, resource }))).json();
  return { token, clientId, end: () => go("/disconnect", form({ clientId })) };
}
