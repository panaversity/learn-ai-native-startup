// Why: WhatsApp as a channel. A linked number acts as its member, with that member's rights and no more.
import { z } from "zod";
import { answerQuestion } from "../closing/start.ts";
import { CHAT, conversationFor, conversationName } from "../conversations.ts";
import { hex, hmac, sameText } from "../crypto.ts";
import { database } from "../db.ts";
import type { ReceiptFile } from "../receipts.ts";
import { tenantOfNumber } from "../tenant.ts";
import { fetchPhoto, sendText } from "./graph.ts";
import { inviteNumber, unlinkMember } from "./link.ts";
import { releaseHeld, wakeSender } from "./send.ts";

const Incoming = z.object({
  from: z.string().regex(/^\d{6,15}$/),
  id: z.string().min(1).max(300),
  timestamp: z.string().regex(/^\d{1,12}$/), // when it was written, in seconds
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  image: z.object({ id: z.string(), caption: z.string().optional() }).optional(),
  context: z.object({ id: z.string().optional() }).optional(),
});
export type InMessage = z.infer<typeof Incoming>;
const Hook = z.object({ entry: z.array(z.object({ changes: z.array(z.object({ value: z.object({ metadata: z.object({ phone_number_id: z.string() }).optional(), messages: z.array(z.unknown()).optional() }) })) })) });

/** Checks Meta's signature, leaves each message in the queue, and answers at once, as Meta asks. */
export async function whatsappWebhook(request: Request, env: Env): Promise<Response> {
  const secret = env.WHATSAPP_APP_SECRET ?? "";
  if (secret.length < 16 || !env.WHATSAPP_VERIFY_TOKEN) return new Response("Not found", { status: 404 }); // not set up
  if (request.method === "GET") {
    const ask = new URL(request.url).searchParams;
    const ok = ask.get("hub.mode") === "subscribe" && sameText(ask.get("hub.verify_token") ?? "", env.WHATSAPP_VERIFY_TOKEN);
    return ok ? new Response(ask.get("hub.challenge") ?? "") : new Response("Refused", { status: 403 });
  }
  if (request.method !== "POST") return new Response("Not allowed", { status: 405 });
  const body = await request.text();
  if (!sameText(request.headers.get("x-hub-signature-256") ?? "", `sha256=${hex(await hmac(secret, body))}`)) return new Response("Bad signature", { status: 401 });

  const hook = Hook.safeParse(JSON.parse(body));
  const values = hook.success ? hook.data.entry.flatMap((e) => e.changes.map((c) => c.value)) : [];
  for (const value of values) {
    if (value.metadata?.phone_number_id !== env.WHATSAPP_PHONE_ID) continue;
    for (const raw of value.messages ?? []) {
      const message = Incoming.safeParse(raw);
      if (message.success) await env.EVENTS.send({ kind: "whatsapp", message: message.data });
    }
  }
  return new Response("ok");
}

/** One message, from the queue. If it fails halfway it runs again, and each part of it happens once. */
export async function handleWhatsApp(env: Env, m: InMessage): Promise<void> {
  const tenant = await tenantOfNumber(env, m.from);
  if (!tenant) return inviteNumber(env, m.from);
  const { caller } = tenant;
  const { companyId, memberId } = caller;
  const db = database(env.DATABASE_URL);

  const seen = await db.tx(companyId, async (q) => {
    // Written before this number was this member's: somebody else's words, or an old message sent again.
    if ((await q("SELECT 1 FROM whatsapp_links WHERE member_id = $1 AND linked_at > to_timestamp($2) + interval '10 seconds'", [memberId, Number(m.timestamp)])).length) return true;
    if ((await q("SELECT 1 FROM events_in WHERE source = 'whatsapp' AND event_id = $1", [m.id])).length) return true;
    await q("UPDATE whatsapp_links SET last_heard_at = now() WHERE member_id = $1", [memberId]);
    await releaseHeld(q, memberId);
    return false;
  });
  if (seen) return;

  const say = (body: string) => db.tx(companyId, (q) => q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ($1, $2, $3, 'reply', $4, $5) ON CONFLICT DO NOTHING", [companyId, `chat-${m.id}`, memberId, m.id, body]));
  if (/^\s*(stop|unsubscribe)\s*[.!]?\s*$/i.test(m.text?.body ?? "")) {
    await unlinkMember(env, caller);
    await sendText(env, m.from, "Done. CloseBook won't write to this number again. You can link it again in the app.");
    return;
  }
  const reply = await take(env, caller, m);
  if (reply) await say(reply);
  await db.tx(companyId, (q) => q("INSERT INTO events_in (company_id, source, event_id) VALUES ($1, 'whatsapp', $2) ON CONFLICT DO NOTHING", [companyId, m.id]));
  await wakeSender(env, companyId);
}

/** Gives the message to where it belongs. Returns what to say at once, or null if the worker will answer. */
async function take(env: Env, caller: Parameters<typeof answerQuestion>[1], m: InMessage): Promise<string | null> {
  const { companyId, memberId } = caller;
  const db = database(env.DATABASE_URL);
  const text = (m.text?.body ?? m.image?.caption ?? "").trim().slice(0, 4000);

  if (m.context?.id) {
    const [about] = await db.tx(companyId, (q) => q<{ kind: string; ref: string }>("SELECT kind, ref FROM outbox WHERE provider_id = $1 AND to_member = $2", [m.context!.id, memberId]));
    // A phone can be borrowed, so a chat never approves anything.
    if (about?.kind === "approval") return "I can't take a decision here. Please open the link and sign in.";
    if (text && (about?.kind === "question" || about?.kind === "reminder")) {
      const out = await answerQuestion(env, caller, about.ref, text);
      return out.taken ? "Thank you. I've noted your answer." : `I couldn't use that answer. ${out.reason}.`;
    }
  }

  let receipt: ReceiptFile | undefined;
  if (m.image) {
    const photo = await fetchPhoto(env, m.image.id);
    if (photo === "too_big") return "That photo is too big for me. Please send a smaller one.";
    receipt = photo;
  } else if (!text) {
    return "I can read text and photos, but not this kind of message yet. Please type it, or send a photo.";
  }
  const conversation = await db.tx(companyId, (q) => conversationFor(q, CHAT, memberId, m.id));
  const out = await env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, conversation)).receive(memberId, { id: m.id, text: text || "(a photo, with no message)", ...(receipt && { receipt }) });
  return out.taken ? null : `I can't take that now. ${out.reason}.`;
}
