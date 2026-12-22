// Why: the only calls to Meta: send a text, send the template, fetch a photo.
import { z } from "zod";
import type { ReceiptFile } from "../receipts.ts";

const Sent = z.object({ messages: z.tuple([z.object({ id: z.string() })]) });
const Media = z.object({ url: z.url(), mime_type: z.string(), file_size: z.coerce.number() });
export const MAX_PHOTO = 1_400_000;

async function call(env: Env, path: string, body?: object): Promise<unknown> {
  const response = await fetch(`https://graph.facebook.com/${env.GRAPH_VERSION}/${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${env.WHATSAPP_TOKEN}`, ...(body && { "content-type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`WhatsApp answered ${response.status}`); // not its text, which can repeat a phone number
  return response.json();
}
const post = async (env: Env, to: string, content: object) =>
  Sent.parse(await call(env, `${env.WHATSAPP_PHONE_ID}/messages`, { messaging_product: "whatsapp", recipient_type: "individual", to, ...content })).messages[0].id;

/** Gives WhatsApp's own ID for it, which a reply names. */
export const sendText = (env: Env, to: string, text: string) => post(env, to, { type: "text", text: { body: text.slice(0, 4000), preview_url: false } });
export const sendTemplate = (env: Env, to: string) => post(env, to, { type: "template", template: { name: env.WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_LANGUAGE } } });

export async function fetchPhoto(env: Env, mediaId: string): Promise<ReceiptFile | "too_big"> {
  const { url, mime_type, file_size } = Media.parse(await call(env, encodeURIComponent(mediaId)));
  if (file_size > MAX_PHOTO) return "too_big";
  // Our key goes along, so only to Meta's own address.
  if (!/^https:\/\/([\w-]+\.)+(fbsbx\.com|facebook\.com|whatsapp\.net)\//.test(url)) throw new Error("The photo is at an address we don't know");
  const response = await fetch(url, { headers: { authorization: `Bearer ${env.WHATSAPP_TOKEN}` }, redirect: "manual", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`The photo's address answered ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return bytes.length > MAX_PHOTO ? "too_big" : { mimeType: mime_type.split(";")[0]!, bytes };
}
