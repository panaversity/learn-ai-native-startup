// Why: Meta's side of the chat channel, made up, for every test that writes to CloseBook on WhatsApp.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { mail } from "../src/email.ts";
import { as, browser, eventually } from "./people.ts";

type Sent = { to: string; type: string; text?: { body: string }; template?: { name: string } };
/** What we sent by WhatsApp. */
export let sent: (Sent & { id: string })[] = [];
/** What we sent by email. */
export const letters: { to: string; subject: string; text: string }[] = [];
const photo = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);

/** Call it once at the top of a test file. */
export const withMeta = () => {
  beforeEach(() => {
    [sent, letters.length] = [[], 0];
    vi.spyOn(mail, "send").mockImplementation(async (_env, letter) => void letters.push(letter));
    const real = globalThis.fetch;
    // Meta's side, made up: it takes messages and hands out one photo.
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const request = new Request(input as RequestInfo, init as RequestInit);
      const url = new URL(request.url);
      if (url.hostname === "graph.facebook.com") {
        expect(request.headers.get("authorization")).toBe("Bearer made-up-whatsapp-token");
        if (request.method === "GET") return Response.json({ url: "https://lookaside.fbsbx.com/photo", mime_type: "image/png", file_size: photo.length });
        const body = (await request.json()) as Sent;
        const id = `wamid.out-${crypto.randomUUID()}`;
        sent.push({ ...body, id });
        return Response.json({ messages: [{ id }] });
      }
      if (url.hostname === "lookaside.fbsbx.com") return new Response(photo);
      return real(input as RequestInfo, init as RequestInit);
    });
  });
  afterEach(() => vi.restoreAllMocks());
};

export const newNumber = () => `1555${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
export const deliver = (from: string, message: object, o: { id?: string; signature?: string; phone?: string; at?: number } = {}) => {
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { display_phone_number: "1", phone_number_id: o.phone ?? "made-up-phone-id" }, contacts: [{ wa_id: from }], messages: [{ from, id: o.id ?? `wamid.${crypto.randomUUID()}`, timestamp: String(Math.floor((o.at ?? Date.now()) / 1000)), ...message }] } }] }] });
  const signature = o.signature ?? `sha256=${createHmac("sha256", "made-up-app-secret").update(body).digest("hex")}`;
  return browser().post("/channels/whatsapp", JSON.parse(body), { "x-hub-signature-256": signature });
};
export const text = (body: string, quoted?: string) => ({ type: "text", text: { body }, ...(quoted && { context: { id: quoted } }) });
export const to = (number: string) => sent.filter((s) => s.to === number);
export const settle = () => new Promise((r) => setTimeout(r, 800)); // time enough for the queue

/** Links a number the real way: a message, the code that comes back, and the code typed in the app. */
export async function link(companyId: string, member: string) {
  const number = newNumber();
  await deliver(number, text("hello"));
  const [invitation] = await eventually(() => to(number), (s) => s.length > 0);
  const code = /\b\d{8}\b/.exec(invitation!.text!.body)![0];
  const person = await as(companyId, member);
  expect((await person.post("/api/v1/whatsapp", { number, code })).status).toBe(200);
  sent = sent.filter((s) => s.to !== number);
  return { number, person, invitation: invitation!, code };
}
