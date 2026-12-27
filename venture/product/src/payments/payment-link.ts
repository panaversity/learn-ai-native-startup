// Step 37: payment by elicitation. The chat never takes payment details: the
// connector asks the host to open OUR OWN payment page in the person's browser
// (MCP URL-mode elicitation), and sends the same link as text where the app has
// no elicitation. This module only signs and checks that link; the page itself
// and its sign-in check are outside it.
//
// Nothing here accepts card details: the link's fields are parsed strictly, so an
// extra field - a card number, a CVC, an expiry - is refused before any code runs.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { Refused } from "../core/errors.js";

export const PAYMENT_PURPOSES = ["pay", "update-payment-method"] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

/**
 * The only fields a payment link accepts. `.strict()` is the rule: anything else
 * (a card number, a CVC, an expiry) is a parse error, so no function takes one.
 */
export const paymentLinkRequestSchema = z
  .object({
    companyId: z.string().min(1),
    purpose: z.enum(PAYMENT_PURPOSES),
    /** Our own page's address, from configuration: never a chat app's address. */
    baseUrl: z.string().regex(/^https?:\/\/[^\s]+$/, "The base URL of our own payment page"),
  })
  .strict();

export type PaymentLinkRequest = z.infer<typeof paymentLinkRequestSchema>;

/** What our own page accepts from the link: one signed token, nothing typed in the chat. */
export const paymentPageRequestSchema = z.object({ token: z.string().min(1) }).strict();

export type PaymentLink = { url: string; token: string; expiresAt: string };

type SealedLink = { companyId: string; purpose: PaymentPurpose; expiresAt: number; nonce: string };

function seal(secret: string, payload: SealedLink): string {
  if (!secret || secret.trim().length === 0) throw new Refused("no-secret", "Payment links need an explicit secret.");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

function unseal(secret: string, token: string, now: Date): SealedLink {
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Refused("bad-link", "The payment link is malformed.");
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    throw new Refused("bad-link", "The payment link is not signed by us.");
  }
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SealedLink;
  if (now.getTime() > payload.expiresAt) throw new Refused("expired", "The payment link has expired; ask for a new one.");
  return payload;
}

/** A signed, expiring link to our own page. The request is parsed strictly first. */
export function signPaymentLink(input: { secret: string; request: unknown; now: Date; ttlMs?: number }): PaymentLink {
  const request = paymentLinkRequestSchema.parse(input.request);
  const expiresAt = input.now.getTime() + (input.ttlMs ?? 15 * 60 * 1000);
  const token = seal(input.secret, {
    companyId: request.companyId,
    purpose: request.purpose,
    expiresAt,
    nonce: randomBytes(12).toString("base64url"),
  });
  const base = request.baseUrl.endsWith("/") ? request.baseUrl.slice(0, -1) : request.baseUrl;
  return { url: `${base}/pay?token=${encodeURIComponent(token)}`, token, expiresAt: new Date(expiresAt).toISOString() };
}

/** The page checks the signature and the expiry; the company comes from the sealed token. */
export function openPaymentLink(input: { secret: string; token: string; now: Date }): { companyId: string; purpose: PaymentPurpose; expiresAt: string } {
  const payload = unseal(input.secret, input.token, input.now);
  return { companyId: payload.companyId, purpose: payload.purpose, expiresAt: new Date(payload.expiresAt).toISOString() };
}

/** MCP URL-mode elicitation: the host opens our page in the browser, outside the chat. */
export function paymentElicitation(link: PaymentLink): { mode: "url"; url: string; message: string } {
  return { mode: "url", url: link.url, message: "Open this page to pay on our own site. No payment details are entered in the chat." };
}

/** Apps without elicitation get the same link as plain text. */
export function paymentFallbackText(link: PaymentLink): string {
  return `Pay on our own page (not in the chat): ${link.url} - this link expires at ${link.expiresAt}.`;
}
