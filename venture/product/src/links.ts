// Why: a link names one person and one thing, ends at a set time, and can't be changed or used for the other kind.
import { z } from "zod";
import { canonical } from "./dsor/door.ts";

const Claims = z.strictObject({ companyId: z.string(), proposalId: z.string(), memberId: z.string(), expiresAt: z.number() });
export type LinkClaims = z.infer<typeof Claims>;
const Upload = z.strictObject({ companyId: z.string(), memberId: z.string(), uploadId: z.string(), conversationId: z.string(), expiresAt: z.number(), /** Set if it is the bill for one question. */ questionId: z.string().optional() });
export type UploadClaims = z.infer<typeof Upload>;

/** Lets the review screen sign exactly what it showed. No `expiresAt`, so it never passes for a link. */
const Ticket = z.strictObject({ companyId: z.string(), memberId: z.string(), proposalId: z.string(), payloadHash: z.string(), ticketUntil: z.number() });
export type TicketClaims = z.infer<typeof Ticket>;

/** Says that one person was asked about one exact action. It isn't secret. */
const Confirmation = z.strictObject({ companyId: z.string(), memberId: z.string(), tool: z.string(), args: z.string(), payloadHash: z.string(), confirmUntil: z.number() });
export type ConfirmClaims = z.infer<typeof Confirmation>;

/** Sent to QuickBooks and back, so that what comes back is what this owner began. */
const QuickBooksState = z.strictObject({ companyId: z.string(), memberId: z.string(), quickBooksUntil: z.number() });
export type QuickBooksState = z.infer<typeof QuickBooksState>;

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const fromBase64url = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

/** To change the secret without breaking the links people hold, set "new,old". The first signs, and each may open. */
const secrets = (all: string) => all.split(",");

function key(secret: string): Promise<CryptoKey> {
  if (secret.length < 32) throw new Error("LINK_SECRET must be at least 32 characters");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signLink(secret: string, claims: LinkClaims | UploadClaims | TicketClaims | ConfirmClaims | QuickBooksState): Promise<string> {
  const body = base64url(new TextEncoder().encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("HMAC", await key(secrets(secret)[0]!), new TextEncoder().encode(body));
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

/** The claims, or null if we didn't sign exactly this. The door checks the time and the person. */
export const openLink = (secret: string, token: string) => open(secret, token, Claims);
export const openUpload = (secret: string, token: string) => open(secret, token, Upload);
export const openConfirmation = (secret: string, token: string) => open(secret, token, Confirmation);
export const sealConfirmation = (secret: string, { args, ...claims }: Omit<ConfirmClaims, "args"> & { args: Record<string, unknown> }) => signLink(secret, { ...claims, args: canonical(args) });
export const openQuickBooksState = (secret: string, token: string) => open(secret, token, QuickBooksState);
export const openTicket = (secret: string, token: string) => open(secret, token, Ticket);

async function open<T>(secret: string, token: string, claims: z.ZodType<T>): Promise<T | null> {
  const [body, signature, ...rest] = token.split(".");
  if (!body || !signature || rest.length) return null;
  try {
    for (const s of secrets(secret)) {
      if (await crypto.subtle.verify("HMAC", await key(s), fromBase64url(signature), new TextEncoder().encode(body))) return claims.parse(JSON.parse(new TextDecoder().decode(fromBase64url(body))));
    }
    return null;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("LINK_SECRET")) throw error;
    return null;
  }
}
