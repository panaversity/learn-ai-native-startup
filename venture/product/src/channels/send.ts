// Why: sends what is in the outbox, by WhatsApp to a member who linked a number, and by email to the rest.
// A crash between sending and writing it down can send one twice. It never loses one.
import { database, type Query } from "../db.ts";
import { mail } from "../email.ts";
import { signLink } from "../links.ts";
import { sendTemplate, sendText } from "./graph.ts";

type Row = { message_id: string; to_member: string; kind: string; ref: string; body: string; nudged_at: Date | null };
type To = { email: string | null; number: string | null; last_heard_at: Date | null };
const FREE_MS = 24 * 3_600_000 - 5 * 60_000; // WhatsApp's 24 hours, less a margin

export const wakeSender = (env: Env, companyId: string) => env.EVENTS.send({ kind: "send", companyId }).then(() => {});

const SUBJECT: Record<string, string> = {
  question: "A question about a payment", reminder: "Reminder: a question about a payment", approval: "Please check this in CloseBook", "month.closed": "Your month is closed", expense: "About an expense", code: "Your code to sign a month",
};

export async function sendWaiting(env: Env, companyId: string): Promise<void> {
  const db = database(env.DATABASE_URL);
  // Taken first, in one statement, so two senders at the same moment never hold the same message.
  const rows = await db.tx(companyId, (q) =>
    q<Row>(`UPDATE outbox SET claimed_at = now() WHERE message_id IN (
        SELECT message_id FROM outbox WHERE sent_at IS NULL AND (claimed_at IS NULL OR claimed_at < now() - interval '2 minutes')
        ORDER BY created_at, message_id LIMIT 20 FOR UPDATE SKIP LOCKED)
      RETURNING message_id, to_member, kind, ref, body, nudged_at`));
  for (const row of rows) {
    try {
      await send(env, companyId, row);
    } catch (error) {
      console.error(`message ${row.message_id} wasn't sent, and will be tried again`, error); // its claim runs out by itself
    }
  }
}

async function send(env: Env, companyId: string, row: Row): Promise<void> {
  const db = database(env.DATABASE_URL);
  const { to, nudged } = await db.tx(companyId, async (q) => ({
    to: (await q<To>("SELECT m.email, w.number, w.last_heard_at FROM members m LEFT JOIN whatsapp_links w USING (company_id, member_id) WHERE m.member_id = $1 AND m.active", [row.to_member]))[0],
    nudged: (await q<{ at: Date | null }>("SELECT max(nudged_at) AS at FROM outbox WHERE to_member = $1", [row.to_member]))[0]?.at,
  }));
  const done = (by: "whatsapp" | "email" | "nobody", providerId: string | null = null) =>
    db.tx(companyId, (q) => q("UPDATE outbox SET sent_at = now(), sent_by = $1, provider_id = $2 WHERE message_id = $3", [by, providerId, row.message_id]));

  if (!to || (!to.number && !to.email)) return void (await done("nobody")); // they left, so there is no one to tell
  if (!to.number) {
    await mail.send(env, { to: to.email!, subject: SUBJECT[row.kind] ?? "From CloseBook", text: `${await fullText(env, db.tx, companyId, row)}\n\n${env.BASE_URL}` });
    return void (await done("email"));
  }
  if (Date.now() - to.last_heard_at!.getTime() < FREE_MS) {
    const hint = row.kind === "question" || row.kind === "reminder" ? "\n\nTo answer, reply to this message." : "";
    return void (await done("whatsapp", await sendText(env, to.number, (await fullText(env, db.tx, companyId, row)) + hint)));
  }
  // Too long since they wrote. One approved template asks them to, and their next message brings the rest.
  if (nudged && nudged > to.last_heard_at!) return;
  await sendTemplate(env, to.number);
  await db.tx(companyId, (q) => q("UPDATE outbox SET nudged_at = now() WHERE message_id = $1", [row.message_id]));
}

/** Messages held back until the member wrote again. */
export const releaseHeld = (q: Query, memberId: string) => q("UPDATE outbox SET claimed_at = NULL WHERE to_member = $1 AND sent_at IS NULL", [memberId]);

async function fullText(env: Env, tx: ReturnType<typeof database>["tx"], companyId: string, row: Row): Promise<string> {
  if (row.kind !== "approval") return row.body;
  const [p] = await tx(companyId, (q) => q<{ expires_at: Date }>("SELECT expires_at FROM proposals WHERE proposal_id = $1", [row.ref]));
  return `${row.body}\n\nOpen this to see it and decide. You will need to sign in:\n${await approvalUrl(env, companyId, row.to_member, row.ref, p!.expires_at)}`;
}

export const approvalUrl = async (env: Env, companyId: string, memberId: string, proposalId: string, expiresAt: Date) =>
  `${env.BASE_URL}/approve/${await signLink(env.LINK_SECRET, { companyId, proposalId, memberId, expiresAt: expiresAt.getTime() })}`;
