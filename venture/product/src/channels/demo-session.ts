// The demo's stand-in for a signed-in session: an HMAC-signed, expiring
// {userId, companyId}. The real product uses Better Auth (step 20); this keeps
// the demo's company OUT of the request body until then.

import { createHmac, timingSafeEqual } from "node:crypto";
import { Refused } from "../core/errors.js";

export type DemoSession = { userId: string; companyId: string; expiresAt: number };

function sign(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function signDemoSession(secret: string, session: DemoSession): string {
  if (!secret) throw new Error("A demo session secret is required; refusing to sign without one.");
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${body}.${sign(secret, body)}`;
}

export function verifyDemoSession(secret: string, token: string, now: Date): DemoSession {
  if (!secret) throw new Error("A demo session secret is required; refusing to verify without one.");
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Refused("bad-session", "The session token is malformed.");
  const expected = sign(secret, body);
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    throw new Refused("bad-session", "The session token is not signed by us.");
  }
  const session = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DemoSession;
  if (now.getTime() > session.expiresAt) throw new Refused("expired-session", "The session token has expired.");
  return session;
}
