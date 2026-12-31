// Why: someone with the owner's phone can record a small false expense. So the owner reads the week's expenses once,
// by email, because the phone is what we don't trust here. The founder chose weekly: a message for each one is noise.
import { wakeSender } from "./channels/send.ts";
import { database } from "./db.ts";
import { fromMinor, toMinor } from "./money.ts";

const SHOWN = 50;
type Row = { date: string; what: string; amount: string; currency: string; credit: string; paid_from: string };

/** The seven days before `monday`, in UTC. No expenses, no message. */
export async function tellOwners(env: Env, companyId: string, monday: string): Promise<void> {
  const left = await database(env.DATABASE_URL).tx(companyId, async (q) => {
    const rows = await q<Row>(
      `SELECT DISTINCT ON (p.proposal_id) e->>'date' AS date, e->>'description' AS what, e #>> '{money,amount}' AS amount, e #>> '{money,currency}' AS currency, e->>'credit' AS credit, coalesce(c.name, e->>'credit') AS paid_from
       FROM proposals p JOIN audit a USING (company_id, proposal_id) CROSS JOIN LATERAL jsonb_array_elements(p.payload #> '{posting,entries}') e
       LEFT JOIN accounts c ON c.company_id = p.company_id AND c.code = e->>'credit'
       WHERE p.operation = 'record_expense' AND p.status = 'COMMITTED' AND a.outcome = 'COMMITTED'
         AND a.at >= ($1::date - 7)::timestamp AT TIME ZONE 'UTC' AND a.at < $1::date::timestamp AT TIME ZONE 'UTC'
       ORDER BY p.proposal_id, a.at`, [monday]);
    if (rows.length === 0) return 0;
    rows.sort((a, b) => a.date.localeCompare(b.date) || a.what.localeCompare(b.what));
    const cash = rows.filter((r) => r.credit === "cash").reduce((sum, r) => sum + toMinor(r.amount), 0n);
    const body = [
      `Last week ${rows.length} ${rows.length === 1 ? "expense was" : "expenses were"} recorded in your shop's name. From cash: ${fromMinor(cash)} ${rows[0]!.currency}.`, "",
      ...rows.slice(0, SHOWN).map((r) => `${r.date}  ${r.amount} ${r.currency}  ${r.what} (${r.paid_from})`),
      ...(rows.length > SHOWN ? [`and ${rows.length - SHOWN} more`] : []), "",
      "Is one of them not yours? Take it back under Records. If somebody else has your phone, unlink its number on your home page: it stops at once.",
    ].join("\n");
    return (await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) SELECT company_id, $1 || ':' || member_id, member_id, 'expenses', $2, $3 FROM members WHERE role = 'owner' AND active ON CONFLICT DO NOTHING RETURNING 1", [`expenses-${monday}`, monday, body])).length;
  });
  if (left > 0) await wakeSender(env, companyId);
}
