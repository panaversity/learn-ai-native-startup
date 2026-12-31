// Why: receipts are evidence, so each is kept as it came, under its own company's key.
import { logFailure } from "./log.ts";
import { database } from "./db.ts";

export type ReceiptFile = { mimeType: string; bytes: Uint8Array };

/** How each kind of file begins. What a file calls itself is only a claim. */
const STARTS: Record<string, (hex: string) => boolean> = {
  "image/jpeg": (h) => h.startsWith("ffd8ff"), "image/png": (h) => h.startsWith("89504e47"), "image/webp": (h) => h.startsWith("52494646") && h.slice(16, 24) === "57454250",
};
const MAX_BYTES = 1_400_000; // it is also kept in the conversation, where one record holds 2 MB

const keyFor = (companyId: string, sha256: string) => `company/${companyId}/receipts/${sha256}`;

/** Written before the file is, so that a deletion can find every file. */
export const noteFile = (env: Env, companyId: string, file: string, conversationId = "") => database(env.DATABASE_URL).tx(companyId, (q) =>
  q("INSERT INTO files (company_id, file, conversation_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [companyId, file, conversationId]));

/** The ID is the file's own fingerprint, so the same photo sent twice has the same ID. */
export async function keepReceipt(env: Env, companyId: string, conversationId: string, file: ReceiptFile, maxBytes = MAX_BYTES): Promise<string> {
  if (!STARTS[file.mimeType]?.(Buffer.from(file.bytes.slice(0, 12)).toString("hex"))) throw new Error("Send the receipt as a photo: JPEG, PNG or WebP");
  if (file.bytes.byteLength === 0 || file.bytes.byteLength > maxBytes) throw new Error(`The photo must be under ${maxBytes / 1_000_000} MB`);
  const bytes = new Uint8Array(file.bytes); // a plain copy, as the hash needs
  const sha256 = Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
  await noteFile(env, companyId, `receipts/${sha256}`, conversationId);
  await env.RECEIPTS.put(keyFor(companyId, sha256), bytes, { httpMetadata: { contentType: file.mimeType } });
  return sha256;
}

/** The photo as it came, for a person of this shop. Nothing in it can run. If its bytes no longer fit its fingerprint, it isn't the proof that somebody signed for, and nobody sees it. */
export async function readReceipt(env: Env, companyId: string, sha256: string): Promise<Response | null> {
  const file = await env.RECEIPTS.get(keyFor(companyId, sha256));
  const type = file?.httpMetadata?.contentType ?? "";
  if (!file || !STARTS[type]) return null;
  const bytes = await file.arrayBuffer();
  if (Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex") !== sha256) {
    logFailure("a stored photo no longer fits its fingerprint", new Error());
    return null;
  }
  return new Response(bytes, { headers: { "content-type": type, "content-security-policy": "default-src 'none'; sandbox", "x-content-type-options": "nosniff", "cache-control": "no-store", "referrer-policy": "same-origin" } });
}

export async function hasReceipt(bucket: R2Bucket, companyId: string, sha256: string): Promise<boolean> {
  return (await bucket.head(keyFor(companyId, sha256))) !== null;
}

// A shop's own files, from its bank or its old system: kept as they came, like a receipt.
const fileKey = (companyId: string, sha256: string) => `company/${companyId}/imports/${sha256}`;
export const fingerprint = async (bytes: Uint8Array<ArrayBuffer>) => Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
export const keepFile = async (env: Env, companyId: string, sha256: string, bytes: Uint8Array) => { await noteFile(env, companyId, `imports/${sha256}`); await env.RECEIPTS.put(fileKey(companyId, sha256), bytes, { httpMetadata: { contentType: "text/csv" } }); };
export const hasFile = async (bucket: R2Bucket, companyId: string, sha256: string) => (await bucket.head(fileKey(companyId, sha256))) !== null;
