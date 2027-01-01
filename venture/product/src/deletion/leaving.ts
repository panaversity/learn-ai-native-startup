// Why: a shop leaves and asks us to delete its data. The founder decided on 2026-12-31: its chats, feedback and access log
// go now, and its books, bills and approvals are kept apart for 90 days, as evidence if there is a dispute.
// It runs with the tables' owner's login, like every deletion.
import type { Db } from "../db.ts";
import { type AskedBy, erase, erasePeople, NotNow, type Remote, TABLES } from "./records.ts";

export const BOOKS_DAYS = 90;

/** What the books, the bills and the approvals need in order to be read later. Every other table is emptied now, so a new one goes unless it is named here. */
export const KEPT = ["companies", "company_ids", "accounts", "entries", "postings", "receipts", "files", "open_documents", "bank_lines", "statements", "proposals", "audit",
  "questions", "steps", "assignments", "jobs", "matters", "case_records", "outside_claims", "members", "charges", "left_shops"] as const satisfies readonly (typeof TABLES)[number][];

export type Leaving = { booksUntil: Date; conversations: number; left: { store: string; left: number }[] };

/** Safe to run again after it broke off. The 90 days count from the first run. */
export async function leave(db: Db, remote: Remote, companyId: string, askedBy: AskedBy): Promise<Leaving> {
  const { until, chats } = await db.tx(companyId, async (q) => {
    const has = async (sql: string) => (await q(`SELECT 1 FROM ${sql} LIMIT 1`, [companyId])).length > 0;
    if (!(await has("companies WHERE company_id = $1"))) throw new NotNow("There is no such company");
    if (await has("subscriptions WHERE company_id = $1 AND status IN ('active', 'past_due')")) throw new NotNow("This shop still has a plan. End it first: with the payment company, or with `npm run bills`");
    if (await has("proposals WHERE company_id = $1 AND status IN ('PENDING', 'APPROVED', 'EXECUTING', 'OUTCOME_UNKNOWN')")) throw new NotNow("Something still waits for a decision, or its result is unknown. Settle it first");
    if (await has("jobs WHERE company_id = $1 AND status NOT IN ('closed', 'sent_back', 'expired', 'stopped', 'needs_person', 'failed')")) throw new NotNow("A close is still under way");
    // Nobody gets in from here on: no sign-in, app, phone number, key or bank feed. So nothing new is written behind us.
    await erasePeople(q, companyId);
    await q("UPDATE members SET active = false WHERE company_id = $1", [companyId]);
    for (const t of TABLES) if (!(KEPT as readonly string[]).includes(t)) await q(`DELETE FROM ${t} WHERE company_id = $1`, [companyId]);
    await q("INSERT INTO left_shops (company_id, asked_by, books_until) VALUES ($1, $2, now() + make_interval(days => $3)) ON CONFLICT DO NOTHING", [companyId, askedBy, BOOKS_DAYS]);
    const [row] = await q<{ books_until: Date }>("SELECT books_until FROM left_shops WHERE company_id = $1", [companyId]);
    // A close isn't a chat: its questions and answers say why an entry is in the books. They go with the books.
    const chats = await q<{ id: string }>(`SELECT DISTINCT conversation_id AS id FROM assignments WHERE company_id = $1 AND conversation_id NOT LIKE 'process:%'
      UNION SELECT conversation_id FROM erasures WHERE company_id = $1 AND conversation_id IS NOT NULL AND done_at IS NULL`, [companyId]);
    return { until: row!.books_until, chats: chats.map((c) => c.id) };
  });
  const left: Leaving["left"] = [];
  for (const id of chats) for (const l of (await erase(db, remote, companyId, id, askedBy)).result) if (l.left) left.push({ store: `${id}, ${l.store}`, left: l.left });
  // Look again, in a new transaction. Turning the members off was itself written in the access log.
  await db.tx(companyId, async (q) => {
    for (const t of TABLES) {
      if ((KEPT as readonly string[]).includes(t)) continue;
      await q(`DELETE FROM ${t} WHERE company_id = $1`, [companyId]);
      const [n] = await q<{ n: number }>(`SELECT count(*)::int AS n FROM ${t} WHERE company_id = $1`, [companyId]);
      if (n!.n) left.push({ store: t, left: n!.n });
    }
  });
  return { booksUntil: until, conversations: chats.length, left };
}

/** The shops whose 90 days are over. */
export async function overdue(db: Db): Promise<string[]> {
  const shops: string[] = [];
  for (const { company_id: id } of await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids")))
    if ((await db.tx(id, (q) => q("SELECT 1 FROM left_shops WHERE company_id = $1 AND books_until < now()", [id]))).length) shops.push(id);
  return shops;
}
