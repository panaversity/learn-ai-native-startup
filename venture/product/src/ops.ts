// Why: the founder's emergency switch. One signed call stops new work for one shop or for everyone.
import { hex, hmac } from "./crypto.ts";

/** Signs one order at one moment. The script and the check both use it. */
export async function signOps(secret: string, body: string, at: number): Promise<string> {
  if (secret.length < 32) throw new Error("OPS_SECRET must be at least 32 characters");
  return `t=${at},v1=${hex(await hmac(secret, `ops:${at}.${body}`))}`;
}
