// Why: ties one phone number to one member. The code reaches the phone, and is typed in while signed in,
// so the same person holds both.
import { hex, hmac, sameText } from "../crypto.ts";
import { database, type Query } from "../db.ts";
import type { Caller } from "../dsor/port.ts";
import { sendText } from "./graph.ts";
import { wakeSender } from "./send.ts";

const MINUTES = 10;
const TRIES = 5;
const hash = async (env: Env, number: string, code: string) => hex(await hmac(env.LINK_SECRET, `whatsapp:${number}:${code}`));
const named = (q: Query, number: string) => q("SELECT set_config('app.number', $1, true)", [number]);

/** What a number we don't know gets, at most once a minute, whatever it wrote. */
export async function inviteNumber(env: Env, number: string): Promise<void> {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 100_000_000).padStart(8, "0");
  const codeHash = await hash(env, number, code);
  const isNew = await database(env.DATABASE_URL).tx("", async (q) => {
    await named(q, number);
    return q(`INSERT INTO whatsapp_codes (number, code_hash) VALUES ($1, $2)
      ON CONFLICT (number) DO UPDATE SET code_hash = EXCLUDED.code_hash, sent_at = now(), tries = 0 WHERE whatsapp_codes.sent_at < now() - interval '1 minute' RETURNING 1`, [number, codeHash]);
  });
  if (!isNew.length) return;
  await sendText(env, number, `This is CloseBook. I don't know this number yet, so I can't help here.\n\nTo use it, sign in at ${env.BASE_URL} and enter this number with the code ${code}. The code works for ${MINUTES} minutes. By entering it you agree to get CloseBook's messages here. Send STOP at any time to end them.\n\nIf someone else asked you for this code, don't share it.`);
}

/** False for a wrong, old or overused code, and for a number that another member holds. We don't say which. */
export async function linkNumber(env: Env, { companyId, memberId }: Caller, number: string, code: string): Promise<boolean> {
  const db = database(env.DATABASE_URL);
  const given = await hash(env, number, code);
  // The guess is counted in its own transaction, before we look at it.
  const [row] = await db.tx("", async (q) => {
    await named(q, number);
    return q<{ code_hash: string; tries: number; live: boolean }>(`UPDATE whatsapp_codes SET tries = tries + 1 WHERE number = $1 RETURNING code_hash, tries, sent_at > now() - interval '${MINUTES} minutes' AS live`, [number]);
  });
  if (!row?.live || row.tries > TRIES || !sameText(row.code_hash, given)) return false;
  const done = await db.tx(companyId, async (q) => {
    await named(q, number);
    const used = await q("DELETE FROM whatsapp_codes WHERE number = $1 AND code_hash = $2 RETURNING 1", [number, given]);
    if (!used.length) return false;
    await q("DELETE FROM whatsapp_links WHERE member_id = $1 AND company_id = $2", [memberId, companyId]); // a member has one number
    const linked = await q("INSERT INTO whatsapp_links (number, company_id, member_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1", [number, companyId, memberId]);
    if (!linked.length) return false;
    await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ($1, $2, $3, 'linked', $3, $4)", [companyId, `linked-${crypto.randomUUID()}`, memberId, `The WhatsApp number that ends in ${number.slice(-4)} can now write to CloseBook as you, and gets your messages. If this wasn't you, sign in, unlink it on your home page, and sign out everywhere.`]);
    return true;
  });
  if (done) await wakeSender(env, companyId);
  return done;
}

export const unlinkMember = (env: Env, { companyId, memberId }: Caller) =>
  database(env.DATABASE_URL).tx(companyId, (q) => q("DELETE FROM whatsapp_links WHERE member_id = $1", [memberId]));
