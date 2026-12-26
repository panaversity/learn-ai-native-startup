// Why: a shop's connection to an outside system is its own. The secret is stored for one shop, encrypted, and
// bound to that shop, so that neither a mistake nor a copied row lets one shop's work use another's.
import { database } from "../db.ts";
import { hex, sameText } from "../crypto.ts";

export type Kind = "bank-feed" | "quickbooks";
const about = (companyId: string, kind: Kind) => new TextEncoder().encode(`connection:${companyId}:${kind}`);

async function key(env: Env): Promise<CryptoKey> {
  if (env.CONNECTION_SECRET.length < 32) throw new Error("CONNECTION_SECRET must be at least 32 characters");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.CONNECTION_SECRET)), "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function seal(env: Env, companyId: string, kind: Kind, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: about(companyId, kind) }, await key(env), new TextEncoder().encode(secret));
  return `${Buffer.from(iv).toString("base64url")}.${Buffer.from(sealed).toString("base64url")}`;
}
async function open(env: Env, companyId: string, kind: Kind, row: string): Promise<string> {
  const [iv, sealed] = row.split(".").map((part) => new Uint8Array(Buffer.from(part, "base64url")));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv!, additionalData: about(companyId, kind) }, await key(env), sealed!));
}

/** Makes this shop's own secret for a system, in place of the one before. It is shown once. */
export async function connect(env: Env, companyId: string, memberId: string, kind: Kind): Promise<string> {
  const secret = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  await keep(env, companyId, memberId, kind, secret);
  return secret;
}
async function keep(env: Env, companyId: string, memberId: string, kind: Kind, secret: string, account: string | null = null): Promise<void> {
  const sealed = await seal(env, companyId, kind, secret);
  await database(env.DATABASE_URL).tx(companyId, async (q) => {
    await q("DELETE FROM connections WHERE kind = $1", [kind]);
    await q("INSERT INTO connections (company_id, kind, sealed, made_by, account) VALUES ($1, $2, $3, $4, $5)", [companyId, kind, sealed, memberId, account]);
  });
}

// Tokens another system gives us, which run out and are renewed ---------------------------------------------

export type Tokens = { account: string; access: string; until: number; refresh: string };
const accountHash = async (kind: Kind, account: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${kind}:${account}`)));
/** False if their account belongs to another shop of ours already. */
export async function keepTokens(env: Env, companyId: string, memberId: string, kind: Kind, tokens: Tokens): Promise<boolean> {
  try {
    await keep(env, companyId, memberId, kind, JSON.stringify(tokens), await accountHash(kind, tokens.account));
    return true;
  } catch (error) {
    if ((error as { constraint?: string }).constraint === "connections_account_key") return false;
    throw error;
  }
}
/** Tokens that work. `renew` runs under a lock, so that two jobs never use up one refresh token twice. */
export async function tokensOf(env: Env, companyId: string, kind: Kind, renew: (old: Tokens) => Promise<Tokens>, stale?: string): Promise<Tokens | null> {
  return database(env.DATABASE_URL).tx(companyId, async (q) => {
    const read = async (lock: string) => {
      const [row] = await q<{ sealed: string; account: string }>(`SELECT sealed, account FROM connections WHERE company_id = $1 AND kind = $2 ${lock}`, [companyId, kind]);
      if (!row) return null;
      const tokens = JSON.parse(await open(env, companyId, kind, row.sealed)) as Tokens;
      if (!sameText(row.account, await accountHash(kind, tokens.account))) throw new Error("This connection names another account");
      return tokens;
    };
    const good = (t: Tokens | null) => !t || (t.until > Date.now() + 60_000 && t.access !== stale);
    const now = await read("");
    if (good(now)) return now;
    const mine = await read("FOR UPDATE");
    if (good(mine)) return mine; // another job renewed them while we waited
    const fresh = await renew(mine!);
    await q("UPDATE connections SET sealed = $3 WHERE company_id = $1 AND kind = $2", [companyId, kind, await seal(env, companyId, kind, JSON.stringify(fresh))]);
    return fresh;
  });
}
export const disconnect = (env: Env, companyId: string, kind: Kind, memberId: string): Promise<boolean> =>
  database(env.DATABASE_URL).tx(companyId, async (q) => (await q("DELETE FROM connections WHERE kind = $1 RETURNING 1", [kind])).length > 0, memberId);
export const connected = (env: Env, companyId: string): Promise<{ kind: Kind; made_at: Date }[]> =>
  database(env.DATABASE_URL).tx(companyId, (q) => q("SELECT kind, made_at FROM connections"));

/** This shop's secret, or null. The company comes from the assignment or the signed address, never from a message. */
export async function connectionOf(env: Env, companyId: string, kind: Kind): Promise<string | null> {
  const [row] = await database(env.DATABASE_URL).tx(companyId, (q) => q<{ sealed: string }>("SELECT sealed FROM connections WHERE kind = $1", [kind]));
  return row ? open(env, companyId, kind, row.sealed) : null;
}
