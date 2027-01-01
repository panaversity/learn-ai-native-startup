// Why: where an owner makes and ends keys, adds addresses that we tell, and pauses a worker.
import { z } from "zod";
import { wakeSender } from "../channels/send.ts";
import { database, type Query } from "../db.ts";
import { openDoor } from "../doors.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "../html.ts";
import { may } from "../roles.ts";
import { visitorOf } from "../tenant.ts";
import { quickBooksOn } from "../dsor/quickbooks/client.ts";
import { connect, connected, disconnect } from "./connections.ts";
import { isScope, listKeys, makeKey, revokeKey, SCOPES, type Scope } from "./keys.ts";
import { addWebhook, badAddress, endWebhook, listWebhooks, webhookSecret } from "./webhooks.ts";
import { listWorkers, setStatus } from "./workers.ts";

const home = '<p><a href="/keys">Back to keys</a></p>';
const sorry = (why: string) => page(400, "That didn't work", `<p>${escape(why)}</p>${home}`);
const form = (what: string, inside: string, button: string) => `<form method="post"><input type="hidden" name="do" value="${what}">${inside}<button>${button}</button></form>`;
const hidden = (name: string, value: string) => `<input type="hidden" name="${name}" value="${escape(value)}">`;

/** Every owner hears of it by email: a key somebody else made is worth knowing about. */
const tellOwners = (q: Query, id: string, body: string) => q(
  "INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, $1 || ':' || member_id, member_id, 'key', $2, $3 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING", [`key:${id}`, id, body]);

export async function keysPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/keys");
  if (visitor.kind !== "member") return page(403, "Keys", '<p>Open a shop first.</p><p><a href="/">Home</a></p>');
  const { caller, role } = visitor.tenant;
  const { companyId, memberId } = caller;
  if (!may(role, "manage_keys")) {
    await openDoor(env).refuse(caller, "manage_keys", "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "Keys", '<p>Only an owner can do this.</p><p><a href="/">Home</a></p>');
  }
  const db = database(env.DATABASE_URL);
  if (request.method === "GET") {
    const { keys, hooks, workers } = await db.tx(companyId, async (q) => ({ keys: await listKeys(q), hooks: await listWebhooks(q), workers: await listWorkers(q) }));
    const kinds = (await connected(env, companyId)).map((c) => c.kind);
    const [feed, books] = [kinds.includes("bank-feed"), kinds.includes("quickbooks")];
    return page(200, "Keys for your own software", `
<h2>Keys</h2><p>A key works for you, in this shop only. It can never approve, record or pay anything. It ends when you leave the shop.</p>
${keys.map((k) => `<p>${escape(k.name)}: ${k.scopes.map((s) => SCOPES[s].words).join(". ")}.${k.made_by === memberId ? "" : " Made by another owner."}</p>${form("revoke", hidden("id", k.id), "End this key")}`).join("") || "<p>None yet.</p>"}
<h3>Make a key</h3>${form("make", `<label>What is it for? <input name="name" maxlength="60" required></label>${Object.entries(SCOPES).map(([s, { words }]) => `<label><input type="checkbox" name="scope" value="${s}"> ${words}</label>`).join("")}`, "Make it")}
<h2>Tell my software when a month moves</h2><p>We send the month and its status, and no record.</p>
${hooks.map((h) => `<p>${escape(h.url)}</p>${form("silence", hidden("id", h.id), "Stop telling it")}`).join("")}
${form("tell", '<label>Address, starting with https:// <input name="url" type="url" maxlength="500" required></label>', "Add it")}
<h2>Bank feed</h2><p>${feed ? "Connected, with a secret that is only this shop's." : "Not connected."} It sends us bank lines, and can do nothing else.</p>
${form("feed", "", feed ? "Make a new secret, and end the old one" : "Connect it")}${feed ? form("feed-off", "", "Disconnect it") : ""}
${quickBooksOn(env) ? `<h2>QuickBooks</h2><p>${books ? "Connected. We tell you when your books move there." : "Not connected."}</p><form method="post" action="/quickbooks"><input type="hidden" name="do" value="${books ? "end" : "begin"}"><button>${books ? "Disconnect it" : "Connect it"}</button></form>` : ""}
<h2>Workers</h2>${workers.map((w) => `<p><strong>${w.name}</strong>, version ${w.version}, ${w.status}. ${escape(w.job)}.</p>${w.status === "retired" ? "" : form("worker", hidden("name", w.name) + hidden("status", w.status === "active" ? "suspended" : "active"), w.status === "active" ? "Pause it" : "Let it work again")}`).join("")}
<p>How to use a key: <a href="/api/v1/openapi.json">the description for your developer</a>.</p><p><a href="/">Home</a></p>`);
  }

  const sent = await request.formData();
  const field = (name: string) => String(sent.get(name) ?? "");
  switch (field("do")) {
    case "make": {
      const name = z.string().trim().min(1).max(60).safeParse(field("name"));
      const scopes = [...new Set(sent.getAll("scope").map(String))];
      if (!name.success || !scopes.length || !scopes.every(isScope)) return sorry("Give it a name, and tick what it may do.");
      const made = await db.tx(companyId, async (q) => {
        const key = await makeKey(q, companyId, memberId, name.data, scopes as Scope[]);
        if (key) await tellOwners(q, key.id, `A new key for this shop's software was made. It may: ${(scopes as Scope[]).map((s) => SCOPES[s].words.toLowerCase()).join("; ")}. If no owner made it, end it now on the page for keys.`);
        return key;
      });
      if (!made) return sorry("This shop has ten keys. End one first.");
      await wakeSender(env, companyId);
      return page(200, "Your new key", `<p>Copy it now. We can't show it again.</p><p><code>${made.key}</code></p><p>Keep it where your software keeps its secrets, and never in an email or a chat.</p>${home}`);
    }
    case "revoke": return (await db.tx(companyId, (q) => revokeKey(q, field("id")), memberId)) ? goTo("/keys") : sorry("There is no such key.");
    case "tell": {
      const problem = badAddress(field("url"), env.BASE_URL);
      if (problem) return sorry(`${problem}.`);
      const id = await db.tx(companyId, (q) => addWebhook(q, companyId, memberId, field("url")));
      if (!id) return sorry("This shop has five addresses. End one first.");
      return page(200, "We will tell it", `<p>Your software checks our signature with this secret. Copy it now. We don't show it again.</p><p><code>${await webhookSecret(env.EVENT_SECRET, companyId, id)}</code></p>${home}`);
    }
    case "feed": {
      const secret = await connect(env, companyId, memberId, "bank-feed");
      await db.tx(companyId, (q) => tellOwners(q, `feed-${crypto.randomUUID()}`, "Your shop's bank feed got a new secret. The old one no longer works. If no owner did this, disconnect it on the page for keys."));
      await wakeSender(env, companyId);
      return page(200, "Bank feed", `<p>Give this secret to the service that sends the bank lines. Copy it now. We don't show it again.</p><p><code>${secret}</code></p><p>Address: <code>${escape(`${env.BASE_URL}/events/${companyId}/bank-feed`)}</code></p>${home}`);
    }
    case "feed-off": return (await disconnect(env, companyId, "bank-feed", memberId)) ? goTo("/keys") : sorry("It isn't connected.");
    case "silence": return (await db.tx(companyId, (q) => endWebhook(q, field("id"), "An owner ended it"), memberId)) ? goTo("/keys") : sorry("There is no such address.");
    case "worker": {
      const status = z.enum(["active", "suspended"]).safeParse(field("status"));
      return status.success && (await db.tx(companyId, (q) => setStatus(q, companyId, memberId, field("name"), status.data))) ? goTo("/keys") : sorry("There is no such worker.");
    }
    default: return sorry("Use the buttons on the page.");
  }
}
