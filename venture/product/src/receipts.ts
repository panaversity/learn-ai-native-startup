// Why: receipts are evidence, so each is kept as it came, under its own company's key.
export type ReceiptFile = { mimeType: string; bytes: Uint8Array };

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 1_400_000; // it is also kept in the conversation, where one record holds 2 MB

const keyFor = (companyId: string, sha256: string) => `company/${companyId}/receipts/${sha256}`;

/** The ID is the file's own fingerprint, so the same photo sent twice has the same ID. */
export async function keepReceipt(bucket: R2Bucket, companyId: string, file: ReceiptFile, maxBytes = MAX_BYTES): Promise<string> {
  if (!TYPES.includes(file.mimeType)) throw new Error("Send the receipt as a photo: JPEG, PNG or WebP");
  if (file.bytes.byteLength === 0 || file.bytes.byteLength > maxBytes) throw new Error(`The photo must be under ${maxBytes / 1_000_000} MB`);
  const bytes = new Uint8Array(file.bytes); // a plain copy, as the hash needs
  const sha256 = Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
  await bucket.put(keyFor(companyId, sha256), bytes, { httpMetadata: { contentType: file.mimeType } });
  return sha256;
}

export async function hasReceipt(bucket: R2Bucket, companyId: string, sha256: string): Promise<boolean> {
  return (await bucket.head(keyFor(companyId, sha256))) !== null;
}
