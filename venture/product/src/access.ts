// Why: what the door's audit doesn't see: who got in, who may do what, and what we did ourselves. The database
// writes most lines by itself (migrations/016). Here is the rest, the monthly question to an owner, and their page.
import { z } from "zod";
import { EVERYONE, noteAccess, US } from "./access-log.ts";
import { database, type Query } from "./db.ts";
import { openDoor } from "./doors.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "./html.ts";
import { fingerprint } from "./receipts.ts";
import { may } from "./roles.ts";
import { visitorOf } from "./tenant.ts";

const WORDS: Record<string, string> = {
  signed_in: "Signed in", opened_shop: "Opened this shop", invited: "Invited somebody", asked_to_remove: "Asked to remove a member",
  member_joined: "Joined", member_left: "Left", role_changed: "Role changed",
  app_connected: "Connected an AI app", app_disconnected: "Disconnected an AI app", app_may_sign: "Let an AI app sign months", app_may_not_sign: "No longer lets an AI app sign",
  number_linked: "Linked a WhatsApp number", number_unlinked: "WhatsApp number unlinked",
  key_made: "Made a key", key_ended: "Ended a key", address_added: "Added an address that we tell", address_ended: "An address is no longer told",
  connection_made: "Connected", connection_ended: "Disconnected", document_deleted: "Took out a document",
  worker_active: "Let a worker work again", worker_suspended: "Paused a worker", worker_retired: "Retired a worker",
  conversation_deleted: "Deleted a conversation", exported: "Made a copy of the shop's records", work_stopped: "Stopped new work", work_resumed: "Let work go on", retention_set: "Changed how long data is kept",
  expired: "Deleted by date",
  sso_on: "Turned on sign-in with the company's own provider", sso_off: "Turned off sign-in with the company's own provider",
  access_confirmed: "Confirmed who has access",
};

// Who has access now -----------------------------------------------------------

type Access = { people: { id: string; role: string; number: boolean }[]; apps: { member: string; app: string }[]; keys: { id: string; member: string; scopes: string[] }[]; feeds: string[] };
async function accessNow(q: Query): Promise<Access> {
  return {
    people: await q("SELECT m.member_id AS id, m.role, w.number IS NOT NULL AS number FROM members m LEFT JOIN whatsapp_links w USING (company_id, member_id) WHERE m.active ORDER BY 1"),
    apps: await q("SELECT member_id AS member, client_id AS app FROM app_rights ORDER BY 1, 2"),
    keys: await q("SELECT key_id AS id, made_by AS member, scopes FROM api_keys WHERE revoked_at IS NULL ORDER BY 1"),
    feeds: (await q<{ kind: string }>("SELECT kind FROM connections ORDER BY 1")).map((c) => c.kind),
  };
}
const markOf = (a: Access) => fingerprint(new TextEncoder().encode(JSON.stringify(a)));

/** Once a month, for a shop that was here before the month began. The message has counts; the list is behind the sign-in. */
export const askForReview = (env: Env, companyId: string, now = new Date()): Promise<boolean> => {
  const month = now.toISOString().slice(0, 7);
  return database(env.DATABASE_URL).tx(companyId, async (q) => {
    const asked = await q("INSERT INTO access_reviews (company_id, month) SELECT company_id, $1 FROM companies WHERE EXISTS (SELECT 1 FROM access_log WHERE company_id = companies.company_id AND at < $2::timestamptz) ON CONFLICT DO NOTHING RETURNING 1", [month, `${month}-01T00:00:00Z`]);
    if (!asked.length) return false;
    const { people, apps, keys } = await accessNow(q);
    const count = (role: string) => people.filter((p) => p.role === role).length;
    const body = `Who can get into your shop's books? Now: ${count("owner")} as owner, ${count("reviewer")} as reviewer, ${count("viewer")} as viewer, ${keys.length} keys for software, and ${apps.length} AI apps that may sign. Please look at the list and confirm it: ${env.BASE_URL}/access`;
    await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, $1 || ':' || member_id, member_id, 'access-review', $2, $3 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING", [`access-review:${month}`, month, body]);
    return true;
  });
};

// The owner's page -------------------------------------------------------------

const home = '<p><a href="/">Home</a></p>';
const PER_PAGE = 100;
const Before = z.string().regex(/^\d{1,15}$/).catch("999999999999999");
const minute = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;

export async function accessPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/access");
  if (visitor.kind !== "member") return page(403, "Access", `<p>Open a shop first.</p>${home}`);
  const { caller, role } = visitor.tenant;
  const { companyId, memberId } = caller;
  if (!may(role, "read_access")) {
    await openDoor(env).refuse(caller, "read_access", "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "Access", `<p>Only an owner can see this.</p>${home}`);
  }
  const db = database(env.DATABASE_URL);

  if (request.method === "POST") {
    const mark = String((await request.formData()).get("mark") ?? "");
    const said = await db.tx(companyId, async (q) => {
      const now = await accessNow(q);
      if ((await markOf(now)) !== mark) return "changed";
      const done = await q("UPDATE access_reviews SET confirmed_at = now(), confirmed_by = $1, seen = $2 WHERE month = (SELECT max(month) FROM access_reviews) AND confirmed_at IS NULL RETURNING month", [memberId, JSON.stringify(now)]);
      if (!done.length) return "nothing";
      await noteAccess(q, companyId, memberId, "access_confirmed", String(done[0]!.month));
      return "done";
    });
    return said === "changed" ? page(409, "Please look again", '<p>The list changed while you were looking at it. Nothing was confirmed.</p><p><a href="/access">See it as it is now</a></p>') : goTo("/access");
  }

  const before = Before.parse(new URL(request.url).searchParams.get("before") ?? undefined);
  const { now, names, log, door, review } = await db.tx(companyId, async (q) => ({
    now: await accessNow(q),
    names: new Map((await q<{ id: string; email: string | null }>("SELECT member_id AS id, email FROM members")).map((m) => [m.id, m.email ?? m.id])),
    log: await q<{ log_id: string; company_id: string; at: Date; actor: string; action: string; about: string; detail: string }>("SELECT log_id::text, company_id, at, actor, action, about, detail FROM access_log WHERE log_id < $1 ORDER BY log_id DESC LIMIT $2", [before, PER_PAGE]),
    door: await q<{ at: Date; member_id: string; via: string; operation: string; outcome: string }>("SELECT at, member_id, via, operation, outcome FROM audit ORDER BY audit_id DESC LIMIT $1", [PER_PAGE]),
    review: (await q<{ month: string; confirmed_at: Date | null; confirmed_by: string | null }>("SELECT month, confirmed_at, confirmed_by FROM access_reviews ORDER BY month DESC LIMIT 1"))[0],
  }));
  const name = (id: string) => (id === US ? "CloseBook's own staff" : id ? names.get(id) ?? "somebody who isn't in this shop" : "not known here");
  const about = (l: (typeof log)[number]) => names.get(l.about) ?? l.about.slice(0, 60);
  const table = (head: string[], lines: string[][]) => `<table><tr>${head.map((h) => `<th>${h}`).join("")}${lines.map((l) => `<tr>${l.map((c) => `<td>${escape(c)}`).join("")}`).join("")}</table>`;
  return page(200, "Who can get in, and who did", `
<h2>Who can get in now</h2>
${table(["Who", "As", "WhatsApp"], now.people.map((p) => [name(p.id), p.role, p.number ? "linked" : ""]))}
<p>Keys for your software: ${now.keys.length}. AI apps that may sign months: ${now.apps.length ? now.apps.map((a) => `one of ${escape(name(a.member))}`).join(", ") : "none"}. Bank feed: ${now.feeds.length ? "connected" : "not connected"}. Remove a person on your home page, and a key under <a href="/keys">keys</a>.</p>
${!review ? "<p>Once a month we ask you to confirm this list.</p>" : review.confirmed_at ? `<p>Confirmed for ${review.month} by ${escape(name(review.confirmed_by ?? ""))}, ${minute(review.confirmed_at)}.</p>`
    : `<form method="post"><input type="hidden" name="mark" value="${await markOf(now)}"><p>Is this list right, for ${review.month}?</p><button>Yes, it is right</button></form>`}
<h2>Who got in, and what changed</h2><p>Nobody can change these lines, and we can't either from the product.</p>
${table(["When", "Who", "What", "About"], log.map((l) => [minute(l.at), name(l.actor), `${WORDS[l.action] ?? l.action}${l.company_id === EVERYONE ? ", for every shop" : ""}`, [about(l), l.detail].filter(Boolean).join(", ")]))}
${log.length === PER_PAGE ? `<p><a href="/access?before=${log.at(-1)!.log_id}">Older</a></p>` : ""}
<h2>What was done to the books</h2><p>The last ${PER_PAGE} decisions, refusals among them.</p>
${table(["When", "Who", "What", "Outcome"], door.map((d) => [minute(d.at), `${name(d.member_id)}${d.via === "agent" ? ", through a worker or an app" : ""}`, d.operation.replaceAll("_", " "), d.outcome.toLowerCase().replaceAll("_", " ")]))}${home}`);
}
