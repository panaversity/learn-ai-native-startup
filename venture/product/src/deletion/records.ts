// Why: the part of a deletion that is in Postgres, and the order of the whole. It runs on the founder's computer
// with the tables' owner's login, because the Worker's own login can't delete.
//
// The order: write the plan; stop and erase the other stores; erase the rows; look everywhere again; and only
// then write down that it is done. If it breaks off, run it again: the plan is still there.
import type { Db, Query } from "../db.ts";
import type { Left, Order, Plan } from "./stores.ts";

export type AskedBy = "owner" | "member" | "us";
export type Line = { store: string; found: number; left: number };
export type Erasure = { erasureId: string; done: boolean; result: Line[]; kept: string[] };
export type Remote = (order: Order) => Promise<Left | null>;
export class NotNow extends Error {}

export const ERASED = "[erased]";
const LIVE = "('PENDING', 'APPROVED', 'EXECUTING', 'OUTCOME_UNKNOWN')";

/** Every table with a shop's rows, in the order they can go. A test compares it with the database. */
export const TABLES = ["known_names", "left_shops", "tickets", "outside_claims", "releases", "memory", "candidates", "dreams", "experience", "company_skills", "connect_rules", "charges", "subscriptions", "webhook_messages", "webhooks", "api_keys", "workers", "connections", "files", "placeholders", "passages", "documents", "feedback", "usage", "app_rights", "member_events", "case_records", "jobs", "matters", "events_out", "events_in",
  "whatsapp_links", "receipts", "entries", "postings", "open_documents", "bank_lines", "statements", "accounts", "audit", "proposals", "outbox", "questions", "steps", "assignments", "close_schedule", "company_ids", "members", "access_reviews", "access_log", "companies"] as const;

const KEPT_OF_A_CHAT = [
  "Entries in the books, their receipts, the bills people sent for a payment and the approval behind each: they are the shop's accounts",
  "That something was proposed, decided or refused, by which ID and when, without its content",
  "Usage counts and costs, which hold no words",
  "A lesson that a person approved from several jobs, without names. An owner can ask us to retire it",
];
const KEPT_OF_A_SHOP = ["This record: IDs, counts and times, and nobody's name"];

const count = async (q: Query, sql: string, params: unknown[]) => (await q<{ n: number }>(`SELECT count(*)::int AS n FROM ${sql}`, params))[0]!.n;

async function begin(db: Db, companyId: string, conversationId: string | null, askedBy: AskedBy): Promise<{ erasureId: string; plan: Plan }> {
  return db.tx(companyId, async (q) => {
    const [open] = await q<{ erasure_id: string; plan: Plan }>("SELECT erasure_id, plan FROM erasures WHERE company_id = $1 AND conversation_id IS NOT DISTINCT FROM $2 AND done_at IS NULL", [companyId, conversationId]);
    if (open) return { erasureId: open.erasure_id, plan: open.plan }; // one that broke off
    if (!(await count(q, "companies WHERE company_id = $1", [companyId]))) throw new NotNow("There is no such company");
    if (!conversationId && (await count(q, "subscriptions WHERE company_id = $1 AND status IN ('active', 'past_due')", [companyId]))) throw new NotNow("This shop still has a plan. End it first: with the payment company, or with `npm run bills`, so that nobody is charged for a shop that is gone");
    const where = "WHERE company_id = $1 AND ($2::text IS NULL OR conversation_id = $2)";
    const both = [companyId, conversationId];
    const ids = async (sql: string, params: unknown[] = both) => (await q<{ id: string }>(sql, params)).map((r) => r.id);
    const stuck = await count(q, `proposals ${where} AND status IN ${conversationId ? LIVE : "('EXECUTING', 'OUTCOME_UNKNOWN')"}`, both);
    if (stuck) throw new NotNow(conversationId ? "Something in this conversation still waits for a decision, or its result is unknown. Settle it first" : "A posting's result is unknown. Settle it first");
    const process = conversationId?.startsWith("process:") ? conversationId.slice("process:".length) : null;
    if (process && (await count(q, "jobs WHERE company_id = $1 AND job_id = $2 AND status NOT IN ('closed', 'sent_back', 'expired', 'stopped', 'needs_person', 'failed')", [companyId, process]))) throw new NotNow("This close is still under way");
    const plan: Plan = {
      conversations: await ids(`SELECT DISTINCT conversation_id AS id FROM assignments ${where}`),
      members: conversationId ? [] : await ids("SELECT member_id AS id FROM members WHERE company_id = $1", [companyId]),
      jobs: conversationId ? (process ? [process] : []) : await ids("SELECT job_id AS id FROM jobs WHERE company_id = $1", [companyId]),
      // A photo stays while an entry in the books rests on it, it is the bill of a payment, or another conversation has it too.
      files: conversationId ? await ids(`SELECT file AS id FROM files f ${where} AND NOT EXISTS (SELECT 1 FROM files o WHERE o.company_id = $1 AND o.file = f.file AND o.conversation_id <> $2)
        AND NOT EXISTS (SELECT 1 FROM receipts r WHERE r.company_id = $1 AND f.file = 'receipts/' || r.sha256)
        AND NOT EXISTS (SELECT 1 FROM questions b WHERE b.company_id = $1 AND f.file = 'receipts/' || b.bill)`) : [],
    };
    if (conversationId && !process && !plan.conversations.length && !(await count(q, `proposals ${where}`, both))) throw new NotNow("There is no such conversation");
    const erasureId = `er-${crypto.randomUUID()}`;
    await q("INSERT INTO erasures (company_id, erasure_id, scope, conversation_id, asked_by, plan) VALUES ($1, $2, $3, $4, $5, $6)", [companyId, erasureId, conversationId ? "conversation" : "company", conversationId, askedBy, JSON.stringify(plan)]);
    return { erasureId, plan };
  });
}

/** The words of one conversation in Postgres, each as a count and an eraser, so that looking and erasing can't differ. */
const words = (conversationId: string): { store: string; where: string; erase: string; more?: unknown[] }[] => {
  // A status holds why, and why can be the reviewer's own words. The status itself stays.
  const process = conversationId.startsWith("process:") ? [`${conversationId.slice("process:".length)}:`] : ["not a process"];
  const refused = "proposals WHERE company_id = $1 AND conversation_id = $2 AND status NOT IN ('COMMITTED')";
  return [
    { store: "Postgres: outbox", where: `outbox WHERE company_id = $1 AND body <> '${ERASED}' AND (starts_with(message_id, 'reply-' || $2 || '-') OR starts_with(message_id, $3) OR ref IN (SELECT question_id FROM questions WHERE company_id = $1 AND conversation_id = $2) OR ref IN (SELECT proposal_id FROM proposals WHERE company_id = $1 AND conversation_id = $2))`, erase: `UPDATE outbox SET body = '${ERASED}', sent_at = COALESCE(sent_at, now()), sent_by = COALESCE(sent_by, 'nobody')`, more: process },
    { store: "Postgres: messages and answers", where: "assignments WHERE company_id = $1 AND conversation_id = $2", erase: "DELETE FROM assignments" },
    { store: "Postgres: tool results", where: "steps WHERE company_id = $1 AND conversation_id = $2", erase: "DELETE FROM steps" },
    { store: "Postgres: questions", where: `questions WHERE company_id = $1 AND conversation_id = $2 AND (question <> '${ERASED}' OR answer <> '${ERASED}')`, erase: `UPDATE questions SET question = '${ERASED}', answer = CASE WHEN answer IS NULL THEN NULL ELSE '${ERASED}' END, status = CASE WHEN status = 'waiting' THEN 'open' ELSE status END` },
    { store: "Postgres: reasons in the audit", where: `audit WHERE company_id = $1 AND reason <> '${ERASED}' AND proposal_id IN (SELECT proposal_id FROM ${refused})`, erase: `UPDATE audit SET reason = '${ERASED}'` },
    { store: "Postgres: proposals that never reached the books", where: `${refused} AND payload <> '{}'`, erase: `UPDATE proposals SET payload = '{}', reason = '${ERASED}'` },
    { store: "Postgres: notes on proposals", where: `proposals WHERE company_id = $1 AND conversation_id = $2 AND note <> '${ERASED}'`, erase: `UPDATE proposals SET note = '${ERASED}'` },
    { store: "Postgres: people's words in the case file", where: `case_records WHERE company_id = $1 AND $2 <> '' AND starts_with(record_key, $3) AND (origin IN ('reported', 'confirmed') OR topic = 'status') AND body NOT LIKE '%${ERASED}'`, erase: `UPDATE case_records SET body = CASE WHEN topic = 'status' THEN split_part(body, ':', 1) || ': ' ELSE '' END || '${ERASED}'`, more: process },
    { store: "Postgres: why a close ended", where: `jobs WHERE company_id = $1 AND $2 <> '' AND job_id || ':' = $3 AND why NOT IN ('', '${ERASED}')`, erase: `UPDATE jobs SET why = '${ERASED}'`, more: process },
    { store: "Postgres: what stands behind placeholders", where: "placeholders WHERE company_id = $1 AND conversation_id = $2", erase: "DELETE FROM placeholders" },
    { store: "Postgres: what we would learn from it", where: "experience WHERE company_id = $1 AND (starts_with(experience_id, 'message:' || $2 || ':') OR experience_id = 'close:' || substr($2, length('process:') + 1))", erase: "DELETE FROM experience" },
    { store: "Postgres: where files came from", where: "files WHERE company_id = $1 AND conversation_id = $2", erase: "DELETE FROM files" },
  ];
};
const eraser = (w: { where: string; erase: string }) => `${w.erase} WHERE ${w.where.slice(w.where.indexOf("WHERE ") + 6)}`;

async function eraseWords(q: Query, companyId: string, conversationId: string, erasureId: string, askedBy: AskedBy): Promise<Line[]> {
  const lines: Line[] = [];
  for (const w of words(conversationId)) {
    const params = [companyId, conversationId, ...(w.more ?? [])];
    lines.push({ store: w.store, found: await count(q, w.where, params), left: 0 });
    await q(eraser(w), params);
  }
  // The case file isn't rewritten in silence: it says that something is gone, when, and at whose request.
  if (conversationId.startsWith("process:")) {
    await q(`INSERT INTO case_records (company_id, matter_id, record_key, kind, origin, source, topic, body, evidence, happened_at)
      SELECT $1, matter_id, 'erasure:' || $3, 'episode', 'observed', 'erasure', 'erasure', $4, $3, now() FROM jobs WHERE company_id = $1 AND job_id = $2 ON CONFLICT DO NOTHING`,
      [companyId, conversationId.slice("process:".length), erasureId, `People's words in this run were erased. Asked for by: ${askedBy}. Decisions, IDs and entries stay`]);
  }
  return lines;
}

/** Nobody can sign in to the shop after this. Says how many people were in no other shop. */
export async function erasePeople(q: Query, companyId: string): Promise<number> {
  // Somebody who is in no other shop goes too, with their sign-ins and their apps' tokens. An accountant of two shops stays.
  const only = `auth."user" u WHERE EXISTS (SELECT 1 FROM auth."member" m WHERE m."userId" = u.id AND m."organizationId" = $1) AND NOT EXISTS (SELECT 1 FROM auth."member" m WHERE m."userId" = u.id AND m."organizationId" <> $1)`;
  const people = (await q<{ id: string; email: string }>(`SELECT id, email FROM ${only}`, [companyId]));
  await q(`DELETE FROM auth."verification" WHERE EXISTS (SELECT 1 FROM unnest($1::text[]) e WHERE position(lower(e) IN lower(identifier)) > 0)`, [people.map((p) => p.email)]);
  for (const t of ["oauthAccessToken", "oauthRefreshToken", "oauthConsent"]) await q(`DELETE FROM auth."${t}" WHERE "referenceId" = $1`, [companyId]);
  await q(`UPDATE auth."session" SET "activeOrganizationId" = NULL WHERE "activeOrganizationId" = $1`, [companyId]);
  await q(`DELETE FROM auth."organization" WHERE id = $1`, [companyId]);
  await q(`DELETE FROM auth."user" WHERE id = ANY($1)`, [people.map((p) => p.id)]);
  return people.length;
}

async function eraseShop(q: Query, companyId: string): Promise<Line[]> {
  const lines: Line[] = [{ store: "Sign-in: people in no other shop", found: await erasePeople(q, companyId), left: 0 }];
  for (const t of TABLES) {
    lines.push({ store: `Postgres: ${t}`, found: await count(q, `${t} WHERE company_id = $1`, [companyId]), left: 0 });
    await q(`DELETE FROM ${t} WHERE company_id = $1`, [companyId]);
  }
  return lines;
}

const inStores = (before: Left, after: Left): Line[] => ([["conversations", "Durable Objects: conversations"], ["drafts", "Durable Objects: drafts of a review"], ["processes", "Workflows"], ["files", "R2: photos and imported files"], ["coordinator", "Coordinator: locks and budget"]] as const)
  .map(([k, store]) => ({ store, found: before[k], left: after[k] }));

/** Deletes one conversation's words, or with `null` the whole shop. Safe to run again after it broke off. */
export async function erase(db: Db, remote: Remote, companyId: string, conversationId: string | null, askedBy: AskedBy): Promise<Erasure> {
  const { erasureId } = await begin(db, companyId, conversationId, askedBy);
  const ask = async (step: Order["step"]) => {
    const left = await remote({ companyId, erasureId, step });
    if (!left) throw new Error("The Worker doesn't see the plan. Do both use the same database?");
    return left;
  };
  const before = await ask("begin");
  await ask("erase");
  const rows = await db.tx(companyId, (q) => (conversationId ? eraseWords(q, companyId, conversationId, erasureId, askedBy) : eraseShop(q, companyId)));
  const after = await ask("end");
  // Look again, in a new transaction, and don't trust what we just did.
  await db.tx(companyId, async (q) => {
    const checks = conversationId ? words(conversationId).map((w) => ({ store: w.store, sql: w.where, params: [companyId, conversationId, ...(w.more ?? [])] }))
      : [...TABLES.map((t) => ({ store: `Postgres: ${t}`, sql: `${t} WHERE company_id = $1`, params: [companyId] })), { store: "Sign-in: people in no other shop", sql: `auth."member" WHERE "organizationId" = $1`, params: [companyId] }];
    for (const c of checks) rows.find((r) => r.store === c.store)!.left = await count(q, c.sql, c.params);
  });
  const result = [...inStores(before, after), ...rows];
  const kept = conversationId ? KEPT_OF_A_CHAT : KEPT_OF_A_SHOP;
  const done = result.every((r) => r.left === 0);
  if (done) await db.tx(companyId, (q) => q("UPDATE erasures SET done_at = now(), plan = NULL, result = $3, kept = $4 WHERE company_id = $1 AND erasure_id = $2", [companyId, erasureId, JSON.stringify(result), JSON.stringify(kept)]));
  return { erasureId, done, result, kept };
}
