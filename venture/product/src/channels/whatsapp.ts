// The WhatsApp channel (Cloud API). The signature is checked first, a duplicate
// delivery is handled once, a number acts only as the member it is linked to,
// and a chat reply can never approve anything - approvals are signed links.

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Caller } from "../core/context.js";
import type { MembershipStore } from "../tenant/memberships.js";

export type WhatsAppRequest = { headers: Record<string, string>; body: string };

export type LinkedMember = { userId: string; companyId: string };

export interface LinkStore {
  byNumber(number: string): Promise<LinkedMember | null>;
  createLinkCode(member: LinkedMember): Promise<string>;
  linkWithCode(number: string, code: string): Promise<boolean>;
  /** Claims a message id atomically: true only for the first delivery. */
  claimMessage(id: string): Promise<boolean>;
}

/** A link code lives for ten minutes; after five wrong tries a number is locked for ten minutes. */
export const LINK_CODE_TTL_MS = 10 * 60_000;
export const LINK_CODE_MAX_ATTEMPTS = 5;

export function memoryLinkStore(now: () => Date = () => new Date()): LinkStore {
  const numbers = new Map<string, LinkedMember>();
  const codes = new Map<string, { member: LinkedMember; expiresAt: number }>();
  const failed = new Map<string, { count: number; lockedUntil: number }>();
  const seen = new Set<string>();
  return {
    async byNumber(number) {
      return numbers.get(number) ?? null;
    },
    async createLinkCode(member) {
      // Random six digits, not sequential: a guesser gets at most five tries, then a lockout.
      let code: string;
      do {
        code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      } while (codes.has(code));
      codes.set(code, { member, expiresAt: now().getTime() + LINK_CODE_TTL_MS });
      return code;
    },
    async linkWithCode(number, code) {
      const at = now().getTime();
      const gate = failed.get(number);
      if (gate && gate.lockedUntil > at) return false;
      if (gate && gate.lockedUntil !== 0) failed.delete(number); // the old lockout has passed
      const row = codes.get(code);
      if (!row || row.expiresAt <= at) {
        if (row) codes.delete(code); // expired codes are never reusable
        const count = (failed.get(number)?.count ?? 0) + 1;
        failed.set(number, { count, lockedUntil: count >= LINK_CODE_MAX_ATTEMPTS ? at + LINK_CODE_TTL_MS : 0 });
        return false;
      }
      codes.delete(code); // one-time
      failed.delete(number);
      numbers.set(number, row.member);
      return true;
    },
    async claimMessage(id) {
      // No await between the check and the write: one winner, even for concurrent copies.
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    },
  };
}

export function verifyWhatsAppSignature(appSecret: string, body: string, header: string | undefined): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", appSecret).update(body).digest("hex")}`;
  const given = Buffer.from(header);
  const want = Buffer.from(expected);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Meta's webhook verification parameters (the GET handshake). */
export type WebhookHandshake = { hubMode: string | null; hubVerifyToken: string | null; hubChallenge: string | null };

/** Reads the handshake parameters from the webhook URL (hub.mode, hub.verify_token, hub.challenge). */
export function handshakeFrom(url: URL): WebhookHandshake {
  return {
    hubMode: url.searchParams.get("hub.mode"),
    hubVerifyToken: url.searchParams.get("hub.verify_token"),
    hubChallenge: url.searchParams.get("hub.challenge"),
  };
}

/**
 * Meta's webhook verification handshake (GET), behind the same /channels/whatsapp
 * route as the message webhook. The mode must be "subscribe" and the token must be
 * the one we set; only then is the challenge echoed back as plain text. A wrong or
 * missing token is 403, and nothing is echoed. The POST path is separate and still
 * requires a valid X-Hub-Signature-256 (verifyWhatsAppSignature above).
 */
export function handleWhatsAppVerification(handshake: WebhookHandshake, verifyToken: string): { status: number; body: string } {
  if (!verifyToken) throw new Error("A WhatsApp verify token is required; refusing to verify without one.");
  if (handshake.hubMode !== "subscribe" || !handshake.hubVerifyToken || !handshake.hubChallenge) {
    return { status: 403, body: "forbidden" };
  }
  const given = Buffer.from(handshake.hubVerifyToken);
  const want = Buffer.from(verifyToken);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return { status: 403, body: "forbidden" };
  return { status: 200, body: handshake.hubChallenge };
}

type Incoming = { id: string; from: string; text: string };

type CloudApiBody = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{ id: string; from: string; text?: { body?: string } }>;
      };
    }>;
  }>;
};

function parseMessage(body: string): Incoming | null {
  let parsed: CloudApiBody;
  try {
    parsed = JSON.parse(body) as CloudApiBody;
  } catch {
    return null; // a signed but malformed body: nothing to act on, never a crash
  }
  const message = parsed.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!message) return null; // a status callback, not a message
  if (typeof message.id !== "string" || typeof message.from !== "string") return null;
  return { id: message.id, from: message.from, text: message.text?.body ?? "" };
}

export type WhatsAppDeps = {
  appSecret: string;
  links: LinkStore;
  memberships: MembershipStore;
  conversationFor: (caller: Caller, conversationId: string) => { send(message: { text: string; receipt?: { name: string; content: string } }): Promise<string> };
  sender: (to: string, text: string) => Promise<void>;
  inviteUrl: string;
};

export async function handleWhatsApp(request: WhatsAppRequest, deps: WhatsAppDeps): Promise<{ status: number }> {
  if (!verifyWhatsAppSignature(deps.appSecret, request.body, request.headers["x-hub-signature-256"])) {
    return { status: 401 };
  }
  const message = parseMessage(request.body);
  if (!message) return { status: 200 };

  // Meta can deliver the same message twice; the atomic claim handles it once.
  if (!(await deps.links.claimMessage(message.id))) return { status: 200 };

  const linked = await deps.links.byNumber(message.from);
  if (!linked) {
    await deps.sender(message.from, `I don't know this number yet. Sign in at ${deps.inviteUrl} and link it with a one-time code.`);
    return { status: 200 };
  }

  const role = await deps.memberships.roleOf(linked.userId, linked.companyId);
  if (!role) {
    await deps.sender(message.from, "That account is no longer a member of the company. Sign in for an invitation.");
    return { status: 200 };
  }

  // The company and role come from the link, never from what the message says.
  const caller: Caller = { userId: linked.userId, companyId: linked.companyId, role };
  const conversation = deps.conversationFor(caller, `whatsapp:${message.from}`);
  const reply = await conversation.send({ text: message.text });
  await deps.sender(message.from, reply);
  return { status: 200 };
}
