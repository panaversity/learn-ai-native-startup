// Why: signing and comparing, in one place.
const utf8 = (text: string) => new TextEncoder().encode(text);

export async function hmac(key: string | ArrayBuffer, text: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? utf8(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, utf8(text));
}
export const hex = (bytes: ArrayBuffer) => Buffer.from(bytes).toString("hex");

/** Takes the same time wherever two texts differ, so a forger learns nothing from the clock. */
export function sameText(a: string, b: string): boolean {
  const [x, y] = [utf8(a), utf8(b)];
  return x.length === y.length && crypto.subtle.timingSafeEqual(x, y);
}
