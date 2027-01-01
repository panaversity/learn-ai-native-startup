// Why: a key lets the shop's own software in. It acts for the owner who made it, does only what its scopes say, and ends
// with that owner's membership. We keep only its hash, so not even we can read it again.
import { database, type Query } from "../db.ts";
import { hex } from "../crypto.ts";

/** What a key can be given. Nothing here approves, records or changes money. */
export const SCOPES = {
  "books:read": { words: "Read totals, months and payments", may: ["get_close_status", "ask_books", "list_transactions", "list_exceptions", "find_double_payments", "list_open_questions", "get_job_status"] },
  "close:start": { words: "Start the close of a month", may: ["start_close"] },
} as const;
export type Scope = keyof typeof SCOPES;
export const isScope = (s: string): s is Scope => Object.hasOwn(SCOPES, s);
const MOST = 10; // live keys in one shop

const hashOf = async (key: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
const random = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("base64url");

/** The key is returned here once, and never again. Null: this shop has enough of them. */
export async function makeKey(q: Query, companyId: string, memberId: string, name: string, scopes: Scope[]): Promise<{ id: string; key: string } | null> {
  if ((await q("SELECT 1 FROM api_keys WHERE revoked_at IS NULL")).length >= MOST) return null;
  const id = random(6);
  const key = `cbk_${random(32)}`;
  await q("INSERT INTO api_keys (company_id, key_id, key_hash, name, scopes, made_by) VALUES ($1, $2, $3, $4, $5, $6)", [companyId, id, await hashOf(key), name, scopes, memberId]);
  return { id, key };
}
export const revokeKey = async (q: Query, id: string): Promise<boolean> => (await q("UPDATE api_keys SET revoked_at = now() WHERE key_id = $1 AND revoked_at IS NULL RETURNING 1", [id])).length > 0;

export type KeyRow = { id: string; name: string; scopes: Scope[]; made_by: string };
export const listKeys = (q: Query) => q<KeyRow>("SELECT key_id AS id, name, scopes, made_by FROM api_keys WHERE revoked_at IS NULL ORDER BY made_at");

/** The shop, the person and the limits behind a key, or null. Asked on every call, so a revoked key is out at once. */
export async function findKey(env: Env, key: string): Promise<{ companyId: string; memberId: string; keyId: string; may: string[] } | null> {
  if (!/^cbk_[\w-]{43}$/.test(key)) return null;
  const hash = await hashOf(key);
  const [row] = await database(env.DATABASE_URL).tx("", async (q) => {
    await q("SELECT set_config('app.key_hash', $1, true)", [hash]);
    return q<{ company_id: string; key_id: string; made_by: string; scopes: string[] }>("SELECT company_id, key_id, made_by, scopes FROM api_keys WHERE key_hash = $1 AND revoked_at IS NULL", [hash]);
  });
  return row ? { companyId: row.company_id, memberId: row.made_by, keyId: row.key_id, may: row.scopes.filter(isScope).flatMap((s) => [...SCOPES[s].may]) } : null;
}
