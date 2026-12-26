// Why: tells a shop's own software that a month moved. It says which month and which job, and no record: what they may
// see they ask for with their key. Signed as standardwebhooks.com describes, so ready-made code can check it.
import { database, type Query } from "../db.ts";
import type { CloseNews } from "../app-events.ts";
import { hmac } from "../crypto.ts";
import { logFailure } from "../log.ts";

export const TOLD = ["close.waiting_for_you", "close.ready_to_approve", "close.ended"]; // the events they hear about
const MOST = 5; // addresses in one shop
const GIVE_UP = 12; // tries, over about two days
const PATIENCE_MS = 10_000;

/** Null if we may send there. Otherwise what is wrong with it. Workers can't reach private networks, and this keeps us from trying. */
export function badAddress(text: string, ours: string): string | null {
  let url: URL;
  try { url = new URL(text); } catch { return "That isn't an address"; }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return "Use a plain https:// address, without a port or a password";
  if (text.length > 500) return "That address is too long";
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (/^[\d.]+$/.test(host) || host.startsWith("[") || !host.includes(".") || /\.(local|localhost|internal|lan|home|corp|test|invalid|onion|arpa)$/.test(host)) return "Use a public name, not a number or a name inside a network";
  if (host === new URL(ours).hostname) return "That is our own address";
  return null;
}

/** Made from our secret and the two IDs, so each address has its own and none is stored. */
export const webhookSecret = async (secret: string, companyId: string, webhookId: string): Promise<string> => {
  if (secret.length < 32) throw new Error("EVENT_SECRET must be at least 32 characters");
  return `whsec_${Buffer.from(await hmac(secret, `webhook:${companyId}:${webhookId}`)).toString("base64")}`;
};
export async function signWebhook(secret: string, id: string, at: number, body: string): Promise<string> {
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  return `v1,${Buffer.from(await hmac(new Uint8Array(key).buffer, `${id}.${at}.${body}`)).toString("base64")}`;
}

export async function addWebhook(q: Query, companyId: string, memberId: string, url: string): Promise<string | null> {
  if ((await q("SELECT 1 FROM webhooks WHERE ended_at IS NULL")).length >= MOST) return null;
  const id = Buffer.from(crypto.getRandomValues(new Uint8Array(6))).toString("base64url");
  await q("INSERT INTO webhooks (company_id, webhook_id, url, made_by) VALUES ($1, $2, $3, $4)", [companyId, id, url, memberId]);
  return id;
}
export const endWebhook = async (q: Query, id: string, why: string): Promise<boolean> => (await q("UPDATE webhooks SET ended_at = now(), ended_why = $1 WHERE webhook_id = $2 AND ended_at IS NULL RETURNING 1", [why, id])).length > 0;
export const listWebhooks = (q: Query) => q<{ id: string; url: string }>("SELECT webhook_id AS id, url FROM webhooks WHERE ended_at IS NULL ORDER BY made_at");

/** Leaves one message for each address. Call it in the transaction that takes the event. */
export async function forWebhooks(q: Query, companyId: string, eventId: string, type: string, news: CloseNews): Promise<void> {
  if (!TOLD.includes(type)) return;
  const body = JSON.stringify({ type, timestamp: new Date().toISOString(), data: { period: news.period, jobId: news.jobId, ...(news.status && { status: news.status }), ...(news.count && { questions: news.count }) } });
  // It ends with the owner who made it, as their keys do.
  await q(`INSERT INTO webhook_messages (company_id, message_id, webhook_id, body)
    SELECT w.company_id, $1 || ':' || w.webhook_id, w.webhook_id, $2 FROM webhooks w JOIN members m ON m.company_id = w.company_id AND m.member_id = w.made_by AND m.active AND m.role = 'owner'
    WHERE w.ended_at IS NULL ON CONFLICT DO NOTHING`, [eventId, body]);
}

export const net = { fetch: (url: string, init: RequestInit) => fetch(url, init) }; // a test replaces it

export async function sendWebhooks(env: Env, companyId: string): Promise<void> {
  const db = database(env.DATABASE_URL);
  const rows = await db.tx(companyId, (q) => q<{ message_id: string; webhook_id: string; url: string; body: string; tries: number }>(
    `WITH turn AS MATERIALIZED (
        SELECT m.message_id FROM webhook_messages m JOIN webhooks w USING (company_id, webhook_id) JOIN members o ON o.company_id = w.company_id AND o.member_id = w.made_by AND o.active AND o.role = 'owner'
        WHERE m.sent_at IS NULL AND m.next_try_at <= now() AND w.ended_at IS NULL ORDER BY m.next_try_at, m.created_at LIMIT 10 FOR UPDATE OF m SKIP LOCKED)
      UPDATE webhook_messages m SET tries = tries + 1, next_try_at = now() + least(interval '2 minutes' * 2 ^ least(tries, 10), interval '6 hours')
      FROM webhooks w WHERE w.company_id = m.company_id AND w.webhook_id = m.webhook_id AND m.message_id IN (SELECT message_id FROM turn) RETURNING m.message_id, m.webhook_id, w.url, m.body, m.tries`));
  await Promise.all(rows.map(async (m) => {
    const ok = await post(env, companyId, m).catch((error: unknown) => (logFailure(`webhook ${m.webhook_id} wasn't reached`, error), false));
    await db.tx(companyId, async (q) => {
      if (ok) return void (await q("UPDATE webhook_messages SET sent_at = now() WHERE message_id = $1", [m.message_id]));
      if (m.tries < GIVE_UP || !(await endWebhook(q, m.webhook_id, "It didn't answer for two days"))) return;
      await q(`INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, $1 || ':' || member_id, member_id, 'webhook', $2, $3 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING`,
        [`webhook-ended:${m.webhook_id}`, m.webhook_id, `We stopped sending to ${new URL(m.url).hostname}. It didn't answer for two days. Add it again on the page for keys once it works.`]);
    });
  }));
}

async function post(env: Env, companyId: string, m: { message_id: string; webhook_id: string; url: string; body: string }): Promise<boolean> {
  if (badAddress(m.url, env.BASE_URL)) return false;
  const at = Math.floor(Date.now() / 1000);
  const signature = await signWebhook(await webhookSecret(env.EVENT_SECRET, companyId, m.webhook_id), m.message_id, at, m.body);
  const answer = await net.fetch(m.url, {
    method: "POST", body: m.body, redirect: "manual", signal: AbortSignal.timeout(PATIENCE_MS), // a redirect could lead anywhere, so it counts as a failure
    headers: { "content-type": "application/json", "user-agent": "CloseBook-Webhooks/1", "webhook-id": m.message_id, "webhook-timestamp": String(at), "webhook-signature": signature },
  });
  await answer.body?.cancel(); // what they say back is never read
  return answer.status >= 200 && answer.status < 300;
}
