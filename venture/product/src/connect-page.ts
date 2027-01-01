// Why: where a person lets an AI app into one of their shops, or doesn't. The sign-in library signs the request
// it sends here, and checks it again when we answer, so nobody can change the app or its address on the way.
import { letSign, signsInChat } from "./app-rights.ts";
import { appName, callAuth } from "./auth.ts";
import { mayConnect, NOT_LET_IN } from "./connect-rules.ts";
import { escape, goTo, page } from "./html.ts";
import { may } from "./roles.ts";
import type { Visitor } from "./tenant.ts";

const failed = (why: string) => page(400, "The app isn't connected", `<p>${escape(why)} Start again from your AI app.</p>`);

export async function askToConnect(env: Env, visitor: Exclude<Visitor, { kind: "stranger" }>, query: string): Promise<Response> {
  const asked = new URLSearchParams(query);
  const name = await appName(env, asked.get("client_id") ?? "");
  const address = URL.canParse(asked.get("redirect_uri") ?? "") ? new URL(asked.get("redirect_uri")!) : null;
  if (name === null || !address) return failed("We don't know this request.");
  if (visitor.kind !== "member") return page(200, "Open a shop first", '<p>An AI app is connected to one shop, and none is open.</p><p><a href="/">Open or create one</a>, then start again from your AI app.</p>');
  const { tenant } = visitor;
  if (!(await mayConnect(env, tenant))) return page(403, "Not allowed", `<p>${NOT_LET_IN} Ask them.</p>`);
  const reviewer = may(tenant.role, "approve_close");
  const signer = reviewer && signsInChat(env);
  return page(200, "Connect an AI app?", `<p>An app that calls itself <strong>${escape(name)}</strong> asks to use <strong>${escape(tenant.company)}</strong> as you, ${escape(visitor.email)} (${tenant.role}).</p>
<p>It will be sent to <strong>${escape(address.host || address.protocol)}</strong>. The name is the app's own claim, so check that address. If you didn't start this, don't allow it.</p>
<ul><li>It can read and do what your role can in this shop, and nothing in your other shops.</li><li>It can't sign a month${signer ? ", unless you say so below" : reviewer ? ". You sign on our page" : ". Only the accountant can"}.</li><li><strong>What it reads goes to the company that runs the app:</strong> OpenAI for ChatGPT, Anthropic for Claude. Its own terms apply. Our own worker answers with Claude only.</li><li>You can disconnect it at any time from your home page.</li></ul>
<form method="post" action="/connect"><input type="hidden" name="oauth_query" value="${escape(query)}"><input type="hidden" name="shop" value="${escape(tenant.caller.companyId)}">${signer ? '<label><input type="checkbox" name="signs" value="yes"> It may also sign months as me, after it asks me. A signed month is locked for good, and we can\'t check that the app really asked. Without this, you sign on our page.</label>' : ""}<button name="decision" value="allow">Allow</button><button name="decision" value="deny">Don't allow</button></form>
<p>For another shop, <a href="/">open it first</a>, then start again.</p>`);
}

export async function answerConnect(request: Request, env: Env, visitor: Exclude<Visitor, { kind: "stranger" }>, fields: Record<string, string>): Promise<Response> {
  const accept = fields.decision === "allow";
  // The shop shown must still be the open one: it may have been switched in another tab.
  if (visitor.kind !== "member" || fields.shop !== visitor.tenant.caller.companyId) return failed("The open shop has changed.");
  if (accept && !(await mayConnect(env, visitor.tenant))) return page(403, "Not allowed", `<p>${NOT_LET_IN} Ask them.</p>`);
  const out = await callAuth(env, request, "/oauth2/consent", { accept, oauth_query: fields.oauth_query ?? "" });
  const { url } = out.ok ? ((await out.json()) as { url?: string }) : {};
  if (!url || !URL.canParse(url, env.BASE_URL)) return failed("This request is too old, or was changed.");
  if (accept) {
    const { caller, role } = visitor.tenant;
    const clientId = new URLSearchParams(fields.oauth_query).get("client_id") ?? ""; // just checked: the library signed it
    await letSign(env, { ...caller, clientId }, fields.signs === "yes" && signsInChat(env) && may(role, "approve_close"));
  }
  if (["javascript:", "data:", "vbscript:", "blob:"].includes(new URL(url, env.BASE_URL).protocol)) return failed("Its address isn't safe.");
  if (url.startsWith("/")) return goTo(url);
  // A form may only lead to our own pages, so the browser goes on from this one.
  return page(200, accept ? "Connected" : "Not connected", `<meta http-equiv="refresh" content="0;url=${escape(url)}"><p><a href="${escape(url)}">Go back to your app</a></p>`);
}
