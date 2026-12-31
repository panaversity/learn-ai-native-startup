// Why: the pages of the door: sign in, open or create a shop, invite and remove people, answer questions.
import { noteAccess } from "./access-log.ts";
import { z } from "zod";
import { callAuth, connectedApps, disconnectApp, mcpUrl, withAuth } from "./auth.ts";
import { letSign } from "./app-rights.ts";
import { answerConnect, askToConnect } from "./connect-page.ts";
import { billWanted } from "./bills.ts";
import { uploadLink } from "./upload-page.ts";
import { approvalUrl } from "./channels/send.ts";
import { linkNumber, unlinkMember } from "./channels/link.ts";
import type { Work } from "./events.ts";
import { answerQuestion } from "./closing/start.ts";
import { database } from "./db.ts";
import { openDoor } from "./doors.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "./html.ts";
import { openLink } from "./links.ts";
import { may, ROLES } from "./roles.ts";
import { providerFor } from "./sso-page.ts";
import { type Tenant, type Visitor, visitorOf } from "./tenant.ts";

const back = '<p><a href="/">Back</a></p>';
const sorry = (status: number, why: string) => page(status, "That didn't work", `<p>${escape(why)}</p>${back}`);
const Email = z.string().trim().toLowerCase().pipe(z.email());

/** Only our own pages that need a sign-in. Anything else is dropped, so a link can't send people elsewhere. */
const nextPage = (value: unknown) => (typeof value === "string" && /^\/(records|feedback|keys|sso|desk|ai-apps|billing|bills(\?month=\d{4}-\d{2})?|(approve|receipt)\/[\w-]+\.[\w-]+|invitation\/[\w-]+|api\/auth\/oauth2\/authorize\?[^\s"'<>\\]{1,4000})$/.test(value) ? value : "/");

/** An AI app sent them here. After signing in they go back to the app's own request, which is then checked from the start. */
function whereNext(params: URLSearchParams): string {
  if (!params.has("client_id")) return nextPage(params.get("next"));
  const asked = new URLSearchParams([...params].filter(([name]) => APP_REQUEST.includes(name)));
  return nextPage(`/api/auth/oauth2/authorize?${asked}`);
}
const APP_REQUEST = ["response_type", "client_id", "redirect_uri", "scope", "state", "resource", "code_challenge", "code_challenge_method"];

function signInForm(next: string, email?: string, problem = "", status = 200): Response {
  const hidden = next === "/" ? "" : `<input type="hidden" name="next" value="${escape(next)}">`;
  const note = problem && `<p><strong>${escape(problem)}</strong></p>`;
  return page(status, "Sign in to CloseBook", email
    ? `${note}<p>We sent a code to ${escape(email)}.</p><form method="post" action="/sign-in">${hidden}<input type="hidden" name="email" value="${escape(email)}"><label>Code <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label><button>Sign in</button></form>`
    : `${note}<form method="post" action="/sign-in">${hidden}<label>Your email <input name="email" type="email" autocomplete="email" required></label><button>Send me a code</button> <button name="how" value="company">Sign in with my company</button></form>`);
}

async function signIn(request: Request, env: Env, fields: Record<string, string>): Promise<Response> {
  const next = nextPage(fields.next);
  const email = Email.safeParse(fields.email);
  if (!email.success) return signInForm(next, undefined, "Please check the email address.", 400);
  if (fields.how === "company") {
    const provider = await providerFor(env, email.data);
    const out = provider && (await callAuth(env, request, "/sign-in/sso", { providerId: provider.providerId, callbackURL: `${env.BASE_URL}${next}`, errorCallbackURL: `${env.BASE_URL}/sign-in?sso=failed` }));
    if (out?.status === 429) return sorry(429, "Too many tries. Please wait a minute.");
    const { url } = out?.ok ? ((await out.json()) as { url?: string }) : {};
    if (!out || !url?.startsWith("https://")) return signInForm(next, undefined, "This company hasn't set that up here. Use a code.", 400);
    // A form may only lead to our own pages, so the browser goes on from this one.
    const on = page(200, "On to your company", `<meta http-equiv="refresh" content="0;url=${escape(url)}"><p><a href="${escape(url)}">Go on to your company's sign-in</a></p>`);
    for (const cookie of out.headers.getSetCookie()) on.headers.append("set-cookie", cookie);
    return on;
  }
  if (fields.code === undefined) {
    const sent = await callAuth(env, request, "/email-otp/send-verification-otp", { email: email.data, type: "sign-in" });
    if (sent.status === 429) return sorry(429, "Too many codes. Please wait a minute.");
    return sent.ok ? signInForm(next, email.data) : sorry(502, "We couldn't send a code. Please try again.");
  }
  const done = await callAuth(env, request, "/sign-in/email-otp", { email: email.data, otp: fields.code.trim() });
  if (done.status === 429) return sorry(429, "Too many tries. Please wait a minute.");
  if (!done.ok) return signInForm(next, email.data, "That code isn't right, or it is too old.", 400);
  return goTo(next, await openShopOf(env, request, next, done.headers.getSetCookie()));
}

// Home -------------------------------------------------------------------------

const roleList = ROLES.map((r) => `<option>${r}</option>`).join("");
const form = (action: string, inside: string, button: string) => `<form method="post" action="${action}">${inside}<button>${button}</button></form>`;
const newCompany = `<h2>Add a shop</h2>${form("/company", '<label>Name <input name="name" maxlength="100" required></label><label>Currency, such as PKR <input name="currency" pattern="[A-Z]{3}" required></label>', "Create")}`;

async function home(request: Request, env: Env, visitor: Exclude<Visitor, { kind: "stranger" }>): Promise<Response> {
  const all = await withAuth(env, (auth) => auth.api.listOrganizations({ headers: request.headers }));
  const open = visitor.kind === "member" ? visitor.tenant : null;
  const others = all.filter((c) => c.id !== open?.caller.companyId).map((c) => form("/switch", `<input type="hidden" name="company" value="${escape(c.slug)}">`, `Open ${escape(c.name)}`)).join("");
  const rest = `${others && `<h2>Your other shops</h2>${others}`}${newCompany}${form("/sign-out", "", "Sign out")}${form("/sign-out-everywhere", "", "Sign out everywhere")}`;
  if (!open) return page(200, "CloseBook", `<p>Signed in as ${escape(visitor.email)}. No shop is open.</p><h2>Tell us</h2><p><a href="/feedback">Something is wrong, missing, unclear or good</a></p>
${rest}`);

  const { companyId, memberId } = open.caller;
  const [people, questions, approvals, [phone]] = await database(env.DATABASE_URL).tx(companyId, async (q) => [
    await q<{ member_id: string; email: string | null; role: string }>("SELECT member_id, email, role FROM members WHERE active ORDER BY email"),
    await q<{ question_id: string; question: string; paid: boolean }>("SELECT q.question_id, q.question, COALESCE(l.direction = 'out', false) AS paid FROM questions q LEFT JOIN bank_lines l ON l.bank_id = q.subject WHERE q.status = 'waiting' ORDER BY q.subject"),
    await q<{ proposal_id: string; period: string; expires_at: Date }>("SELECT proposal_id, period, expires_at FROM proposals WHERE status = 'PENDING' AND reviewer_id = $1 AND expires_at > now()", [memberId]),
    await q<{ number: string }>("SELECT number FROM whatsapp_links WHERE member_id = $1", [memberId]),
  ] as const);
  const apps = await connectedApps(env, memberId, companyId);
  const can = (action: string) => may(open.role, action);
  const links = await Promise.all(approvals.map(async (p) => `<li><a href="${escape(await approvalUrl(env, companyId, memberId, p.proposal_id, p.expires_at))}">${escape(p.period)}</a></li>`));
  return page(200, open.company, `<p>Signed in as ${escape(visitor.email)}, ${open.role}.</p>
${can("decide") && links.length ? `<h2>Waiting for you to check</h2><ul>${links.join("")}</ul>` : ""}
${can("answer_question") && questions.length ? `<h2>Questions for you</h2>${questions.map((q) => { const id = `<input type="hidden" name="question" value="${escape(q.question_id)}">`; return q.paid ? `<p>${escape(q.question)}</p>${form("/bill", id, "Send a photo of the bill")}${form("/answer", `${id}<label>No bill. What was it for? <input name="text" maxlength="2000" required></label>`, "Answer")}` : form("/answer", `${id}<label>${escape(q.question)} <input name="text" maxlength="2000" required></label>`, "Answer"); }).join("")}` : ""}
<h2>People</h2><table>${people.map((p) => `<tr><td>${escape(p.email ?? p.member_id)}<td>${escape(p.role)}<td>${can("remove_member") && p.member_id !== memberId ? form("/remove", `<input type="hidden" name="memberId" value="${escape(p.member_id)}">`, "Remove") : ""}`).join("")}</table>
${can("invite") ? form("/invite", `<label>Invite, by email <input name="email" type="email" required></label><label>As <select name="role">${roleList}</select></label>`, "Invite") : ""}
<h2>WhatsApp</h2>${phone ? `<p>Linked to the number that ends in ${escape(phone.number.slice(-4))}. Send STOP from it to end this. If the phone is lost, unlink it here.</p>${form("/unlink", "", "Unlink this number")}` : `<p>Send any message to CloseBook on WhatsApp. It answers with a code. Enter it here to use that number, and to agree to get messages there. <strong>Meta, which runs WhatsApp, also gets what is written there.</strong></p>${form("/whatsapp", '<label>Your number, with the country code <input name="number" inputmode="tel" required></label><label>Code <input name="code" inputmode="numeric" required></label>', "Link this number")}`}
${can("manage_names") ? '<h2>Names to hide</h2><p><a href="/names">People the AI shouldn\'t see by name</a></p>' : ""}
${can("manage_documents") ? '<h2>Documents</h2><p><a href="/documents">Your shop\'s own rules, such as an expense policy</a></p>' : ""}
${can("import_records") ? '<h2>Records</h2><p><a href="/records">Bring in a month from your bank, or take back a wrong expense</a></p>' : ""}
${can("read_access") ? '<h2>Access</h2><p><a href="/access">Who can get in, and who did</a></p>' : ""}
${can("manage_billing") ? '<h2>Plan and payment</h2><p><a href="/billing">Your plan, your months and what they cost</a></p>' : ""}
${can("manage_sso") ? '<h2>Your company\'s own sign-in</h2><p><a href="/sso">OpenID Connect or SAML, for larger companies</a></p>' : ""}
${can("manage_keys") ? '<h2>Your own software</h2><p><a href="/keys">Keys, addresses we tell, and our workers</a></p>' : ""}
<h2>AI apps</h2><p>To connect one, give it this address: <code>${env.BASE_URL}/mcp</code></p>${can("manage_ai_apps") ? '<p><a href="/ai-apps">What apps are told about this shop, and who may connect one</a></p>' : ""}${apps.length ? apps.map((a) => form("/disconnect", `${escape(a.name)} <input type="hidden" name="clientId" value="${escape(a.clientId)}">`, "Disconnect")).join("") : `<p>To use CloseBook in Claude, ChatGPT or another AI app, add this address there as a connector: ${escape(mcpUrl(env))}</p>`}
${rest}`);
}

// What the forms do --------------------------------------------------------------

type Act = (c: { request: Request; env: Env; tenant: Tenant }, fields: Record<string, string>) => Promise<Response>;
/** Each needs an open shop, and the role the table names. */
const ACTIONS: Record<string, { action: string; run: Act }> = {
  "/invite": { action: "invite", async run({ request, env, tenant }, fields) {
    const input = z.strictObject({ email: Email, role: z.enum(ROLES) }).safeParse(fields);
    if (!input.success) return sorry(400, "Give an email address and one role.");
    const out = await callAuth(env, request, "/organization/invite-member", { ...input.data, organizationId: tenant.caller.companyId });
    if (out.ok) await database(env.DATABASE_URL).tx(tenant.caller.companyId, (q) => noteAccess(q, tenant.caller.companyId, tenant.caller.memberId, "invited", "", input.data.role));
    return out.ok ? goTo("/") : sorry(400, "They couldn't be invited. They may be a member already.");
  } },
  "/remove": { action: "remove_member", async run({ request, env, tenant }, fields) {
    const [member] = await database(env.DATABASE_URL).tx(tenant.caller.companyId, (q) => q<{ email: string }>("SELECT email FROM members WHERE member_id = $1 AND active", [fields.memberId ?? ""]));
    if (!member) return sorry(400, "There is no such member in this shop.");
    // Before it, so that a removal nobody asked for on this page stands out.
    await database(env.DATABASE_URL).tx(tenant.caller.companyId, (q) => noteAccess(q, tenant.caller.companyId, tenant.caller.memberId, "asked_to_remove", fields.memberId));
    const out = await callAuth(env, request, "/organization/remove-member", { memberIdOrEmail: member.email, organizationId: tenant.caller.companyId });
    if (out.ok) await env.EVENTS.send({ kind: "people_changed", companyId: tenant.caller.companyId, memberId: fields.memberId! } satisfies Work);
    return out.ok ? goTo("/") : sorry(400, "They couldn't be removed. A shop needs an owner.");
  } },
  "/bill": { action: "send_bill", async run({ env, tenant }, fields) {
    if (!(await billWanted(env, tenant.caller, fields.question ?? ""))) return sorry(409, "This payment has its answer already.");
    return goTo(new URL((await uploadLink(env, tenant.caller, "page:bill", fields.question)).url).pathname);
  } },
  "/answer": { action: "answer_question", async run({ env, tenant }, fields) {
    const text = (fields.text ?? "").trim();
    const out = text ? await answerQuestion(env, tenant.caller, fields.question ?? "", text) : { taken: false as const, reason: "The answer is empty" };
    return out.taken ? goTo("/") : sorry(400, out.reason);
  } },
  "/disconnect": { action: "disconnect_app", async run({ env, tenant: { caller } }, fields) {
    await letSign(env, { ...caller, clientId: fields.clientId ?? "" }, false);
    await disconnectApp(env, { userId: caller.memberId, companyId: caller.companyId, clientId: fields.clientId ?? "" });
    return goTo("/");
  } },
  "/unlink": { action: "link_number", run: async ({ env, tenant }) => (await unlinkMember(env, tenant.caller), goTo("/")) },
  "/whatsapp": { action: "link_number", async run({ env, tenant }, fields) {
    const [number, code] = [(fields.number ?? "").replace(/\D/g, ""), (fields.code ?? "").trim()];
    return number && (await linkNumber(env, tenant.caller, number, code)) ? goTo("/") : sorry(400, "That code isn't right for this number, or it is too old.");
  } },
};

async function createCompany(request: Request, env: Env, fields: Record<string, string>): Promise<Response> {
  const input = z.strictObject({ name: z.string().trim().min(1).max(100), currency: z.string().regex(/^[A-Z]{3}$/) }).safeParse(fields);
  if (!input.success) return sorry(400, "Give a name, and a currency of three capital letters.");
  const out = await callAuth(env, request, "/organization/create", { ...input.data, slug: crypto.randomUUID() });
  return out.ok ? goTo("/", out.headers.getSetCookie()) : out.status === 403 ? sorry(403, "For now, only people we have invited can open a shop. If your accountant or a colleague asked you to join theirs, use the link in that email.") : sorry(400, "The shop couldn't be created.");
}

/** The one place a company is chosen: from the person's own list, by a name that isn't its ID. */
/** Somebody who signs for many shops comes back from the code to the shop their link is about. The library opens only a shop that they belong to. */
async function openShopOf(env: Env, request: Request, next: string, cookies: string[]): Promise<string[]> {
  const claims = next.startsWith("/approve/") ? await openLink(env.LINK_SECRET, next.slice("/approve/".length)) : null;
  if (!claims) return cookies;
  const headers = new Headers(request.headers);
  headers.set("cookie", cookies.map((c) => c.split(";")[0]).join("; "));
  const out = await callAuth(env, new Request(request.url, { headers }), "/organization/set-active", { organizationId: claims.companyId });
  return out.ok ? [...cookies, ...out.headers.getSetCookie()] : cookies;
}

async function openCompany(request: Request, env: Env, fields: Record<string, string>): Promise<Response> {
  const mine = await withAuth(env, (auth) => auth.api.listOrganizations({ headers: request.headers }));
  const chosen = mine.find((c) => c.slug === fields.company);
  if (!chosen) return sorry(400, "That isn't one of your shops.");
  const out = await callAuth(env, request, "/organization/set-active", { organizationId: chosen.id });
  return out.ok ? goTo("/", out.headers.getSetCookie()) : sorry(400, "It couldn't be opened.");
}

const PATHS = /^\/($|sign-in$|sign-out$|sign-out-everywhere$|unlink$|company$|switch$|invitation\/([\w-]+)$|invite$|remove$|answer$|bill$|whatsapp$|connect$|disconnect$)/;

/** Null when the address isn't one of these pages. */
export async function pages(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const path = PATHS.exec(url.pathname);
  if (!path) return null;
  const isPost = request.method === "POST";
  if (!isPost && request.method !== "GET") return new Response("Not allowed", { status: 405 });
  if (isPost && fromElsewhere(request, env)) return sorry(403, "This came from another site.");
  const fields = isPost ? Object.fromEntries([...(await request.formData())].map(([k, v]) => [k, String(v)])) : {};

  if (url.pathname === "/sign-in") return isPost ? signIn(request, env, fields) : signInForm(whereNext(url.searchParams), undefined, url.searchParams.has("sso") ? "Your company's sign-in didn't let you in. Use a code, or ask an owner." : "");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return url.pathname === "/connect" ? signInForm(whereNext(url.searchParams)) : signInFirst(url.pathname);
  if (url.pathname === "/connect") return isPost ? answerConnect(request, env, visitor, fields) : askToConnect(env, visitor, url.search.slice(1));
  if (url.pathname === "/") return home(request, env, visitor);
  const invitationId = path[2];
  if (invitationId && !isPost) return page(200, "Join this shop", `<p>Signed in as ${escape(visitor.email)}.</p>${form(url.pathname, "", "Accept the invitation")}`);
  if (!isPost) return new Response("Not allowed", { status: 405 });

  if (invitationId) {
    const out = await callAuth(env, request, "/organization/accept-invitation", { invitationId });
    return out.ok ? goTo("/", out.headers.getSetCookie()) : sorry(403, "This invitation isn't for this email address, or it was used already.");
  }
  if (url.pathname === "/sign-out") return goTo("/sign-in", (await callAuth(env, request, "/sign-out", {})).headers.getSetCookie());
  if (url.pathname === "/sign-out-everywhere") {
    const out = await callAuth(env, request, "/revoke-sessions", {});
    return out.ok ? goTo("/sign-in", (await callAuth(env, request, "/sign-out", {})).headers.getSetCookie()) : sorry(502, "That didn't work. Please try again.");
  }
  if (url.pathname === "/company") return createCompany(request, env, fields);
  if (url.pathname === "/switch") return openCompany(request, env, fields);
  const { action, run } = ACTIONS[url.pathname]!;
  if (visitor.kind !== "member") return sorry(403, "Open a shop first.");
  if (!may(visitor.tenant.role, action)) {
    await openDoor(env).refuse(visitor.tenant.caller, action, "NOT_PERMITTED", "You aren't allowed to do this");
    return sorry(403, "You aren't allowed to do this.");
  }
  return run({ request, env, tenant: visitor.tenant }, fields);
}
