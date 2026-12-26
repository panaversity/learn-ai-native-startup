// Why: an AI app can't pass us a photo, so the owner sends it on a page of ours. The link names one person and one
// receipt, ends after an hour, and works once.
import { openDoor } from "./doors.ts";
import type { Caller } from "./dsor/port.ts";
import { escape, fromElsewhere, page, signInFirst } from "./html.ts";
import { openUpload, signLink } from "./links.ts";
import { keepReceipt, noteFile } from "./receipts.ts";
import { visitorOf } from "./tenant.ts";

const HOUR_MS = 3_600_000;
const MAX_BYTES = 10_000_000; // a phone's photo. This one isn't kept in a conversation, so it can be larger
const keyFor = (c: Pick<Caller, "companyId" | "memberId">, uploadId: string) => `company/${c.companyId}/uploads/${c.memberId}/${uploadId}`;

export async function uploadLink(env: Env, { companyId, memberId }: Caller, conversationId: string): Promise<{ url: string; receiptId: string }> {
  const uploadId = `up-${crypto.randomUUID()}`;
  return { receiptId: uploadId, url: `${env.BASE_URL}/receipt/${await signLink(env.LINK_SECRET, { companyId, memberId, uploadId, conversationId, expiresAt: Date.now() + HOUR_MS })}` };
}

/** The receipt that arrived for this link, or null. It looks only among this member's own. */
export async function findUpload(env: Env, caller: Caller, uploadId: string): Promise<string | null> {
  return (await (await env.RECEIPTS.get(keyFor(caller, uploadId)))?.text()) ?? null;
}

const form = (problem = "") => `${problem && `<p><strong>${escape(problem)}</strong></p>`}<form method="post" enctype="multipart/form-data"><label>Photo of the receipt, up to 10 MB <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label><button>Send</button></form>`;

export async function uploadPage(request: Request, env: Env, token: string): Promise<Response> {
  const claims = await openUpload(env.LINK_SECRET, token);
  if (!claims) return page(403, "This link isn't valid", "<p>Ask for a new one.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst(new URL(request.url).pathname);
  if (visitor.kind !== "member" || visitor.tenant.caller.companyId !== claims.companyId || visitor.tenant.caller.memberId !== claims.memberId) {
    return page(403, "This link is for someone else", "<p>Sign in as the person who asked for it, and open the shop it is about.</p>");
  }
  if (Date.now() > claims.expiresAt) return page(410, "This link is too old", "<p>Ask for a new one.</p>");
  if (request.method === "GET") return page(200, "Send a receipt", form());
  if (request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (fromElsewhere(request, env)) return page(403, "Nothing was sent", "<p>This came from another site.</p>");
  const { caller } = visitor.tenant;
  const allowed = await openDoor(env).read(caller, "record_expense", async () => true);
  if (allowed.status !== "OK") return page(403, "Nothing was sent", `<p>${escape(allowed.reason)}.</p>`);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 10_000) return page(413, "Send a receipt", form("That photo is too large."));

  const photo = (await request.formData()).get("photo");
  if (!photo || typeof photo === "string") return page(400, "Send a receipt", form("Choose a photo."));
  let sha256: string;
  try {
    sha256 = await keepReceipt(env, claims.companyId, claims.conversationId, { mimeType: photo.type, bytes: new Uint8Array(await photo.arrayBuffer()) }, MAX_BYTES);
  } catch (error) {
    return page(400, "Send a receipt", form(error instanceof Error ? error.message : "It couldn't be read."));
  }
  await noteFile(env, claims.companyId, `uploads/${claims.memberId}/${claims.uploadId}`, claims.conversationId);
  // Written only if nothing is there, so a second photo can't replace the first.
  const kept = await env.RECEIPTS.put(keyFor(claims, claims.uploadId), sha256, { onlyIf: { etagDoesNotMatch: "*" } });
  return kept ? page(200, "Thank you", "<p>The photo has arrived. Go back to your chat and say that you sent it.</p>") : page(409, "A photo was already sent", "<p>For another receipt, ask for a new link.</p>");
}
