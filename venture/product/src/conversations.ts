// Why: which conversation a member's next message belongs to.
import type { Query } from "./db.ts";

export const conversationName = (companyId: string, conversationId: string) => `company:${companyId}:conversation:${conversationId}`;
/** Conversations that began in WhatsApp. Their answers go back there. */
export const CHAT = "wa-";
/** Marks a proposal that came from a person's own AI app. No conversation of ours waits for it. */
export const VIA_APP = "app:";
/** Marks one that came from our own page. */
export const VIA_PAGE = "page:";

/** True while a call in it sleeps until a person answers. Its next messages would wait too. */
export async function isWaiting(q: Query, conversationId: string): Promise<boolean> {
  const rows = await q(
    `SELECT 1 FROM questions WHERE conversation_id = $1 AND status = 'waiting'
     UNION ALL SELECT 1 FROM proposals WHERE conversation_id = $1 AND status = 'PENDING' AND task_id IS NOT NULL`, [conversationId]);
  return rows.length > 0;
}

/** The member's latest conversation, or a new one if that one waits. A message seen before stays where it went. */
export async function conversationFor(q: Query, prefix: string, memberId: string, messageId: string): Promise<string> {
  const base = `${prefix}${memberId}-`;
  const earlier = await q<{ conversation_id: string; same: boolean }>(
    "SELECT conversation_id, assignment_id = conversation_id || ':' || $2 AS same FROM assignments WHERE member_id = $3 AND starts_with(conversation_id, $1)", [base, messageId, memberId]);
  const before = earlier.find((e) => e.same);
  if (before) return before.conversation_id;
  const latest = Math.max(1, ...earlier.map((e) => Number(e.conversation_id.slice(base.length))));
  return `${base}${(await isWaiting(q, `${base}${latest}`)) ? latest + 1 : latest}`;
}
