// Why: a shop's connection to an outside system is its own. The secret is stored for one shop, encrypted, and
// bound to that shop, so that neither a mistake nor a copied row lets one shop's work use another's.
import { database } from "../db.ts";

export type Kind = "bank-feed";
const about = (companyId: string, kind: Kind) => new TextEncoder().encode(`connection:${companyId}:${kind}`);

async function key(env: Env): Promise<CryptoKey> {
  if (env.CONNECTION_SECRET.length < 32) throw new Error("CONNECTION_SECRET must be at least 32 characters");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.CONNECTION_SECRET)), "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** Makes this shop's own secret for a system, in place of the one before. It is shown once. */
export async function connect(env: Env, companyId: string, memberId: string, kind: Kind): Promise<string> {
  const secret = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: about(companyId, kind) }, await key(env), new TextEncoder().encode(secret));
  await database(env.DATABASE_URL).tx(companyId, async (q) => {
    await q("DELETE FROM connections WHERE kind = $1", [kind]);
    await q("INSERT INTO connections (company_id, kind, sealed, made_by) VALUES ($1, $2, $3, $4)", [companyId, kind, `${Buffer.from(iv).toString("base64url")}.${Buffer.from(sealed).toString("base64url")}`, memberId]);
  });
  return secret;
}
export const disconnect = (env: Env, companyId: string, kind: Kind, memberId: string): Promise<boolean> =>
  database(env.DATABASE_URL).tx(companyId, async (q) => (await q("DELETE FROM connections WHERE kind = $1 RETURNING 1", [kind])).length > 0, memberId);
export const connected = (env: Env, companyId: string): Promise<{ kind: Kind; made_at: Date }[]> =>
  database(env.DATABASE_URL).tx(companyId, (q) => q("SELECT kind, made_at FROM connections"));

/** This shop's secret, or null. The company comes from the assignment or the signed address, never from a message. */
export async function connectionOf(env: Env, companyId: string, kind: Kind): Promise<string | null> {
  const [row] = await database(env.DATABASE_URL).tx(companyId, (q) => q<{ sealed: string }>("SELECT sealed FROM connections WHERE kind = $1", [kind]));
  if (!row) return null;
  const [iv, sealed] = row.sealed.split(".").map((part) => new Uint8Array(Buffer.from(part, "base64url")));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv!, additionalData: about(companyId, kind) }, await key(env), sealed!));
}
