// Why: an approval link names one proposal and one person, ends at a set time, and can't be changed.
import { z } from "zod";

const Claims = z.strictObject({ companyId: z.string(), proposalId: z.string(), memberId: z.string(), expiresAt: z.number() });
export type LinkClaims = z.infer<typeof Claims>;

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const fromBase64url = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

function key(secret: string): Promise<CryptoKey> {
  if (secret.length < 32) throw new Error("LINK_SECRET must be at least 32 characters");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signLink(secret: string, claims: LinkClaims): Promise<string> {
  const body = base64url(new TextEncoder().encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("HMAC", await key(secret), new TextEncoder().encode(body));
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

/** The claims, or null if we didn't sign exactly this. The door checks the time and the person. */
export async function openLink(secret: string, token: string): Promise<LinkClaims | null> {
  const [body, signature, ...rest] = token.split(".");
  if (!body || !signature || rest.length) return null;
  try {
    const good = await crypto.subtle.verify("HMAC", await key(secret), fromBase64url(signature), new TextEncoder().encode(body));
    return good ? Claims.parse(JSON.parse(new TextDecoder().decode(fromBase64url(body)))) : null;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("LINK_SECRET")) throw error;
    return null;
  }
}
