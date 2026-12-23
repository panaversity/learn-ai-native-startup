// Why: whoever asked must hear that a person decided, wherever that person did it.
import { conversationName, VIA_APP, VIA_PAGE } from "../conversations.ts";
import { wakeSender } from "../channels/send.ts";
import { database } from "../db.ts";
import { openDoor } from "../doors.ts";
import type { Outcome } from "../dsor/door.ts";
import type { Caller } from "../dsor/port.ts";
import { PROCESS } from "./case-file.ts";
import { reviewed } from "./start.ts";
import { logJob } from "../log.ts";

/** Also after "already decided": if the first call failed before waking the worker, this one does. */
export async function afterDecision(env: Env, caller: Caller, proposalId: string, out: Outcome): Promise<void> {
  if (out.status === "DENIED" && out.code !== "ALREADY_DECIDED") return;
  const p = await openDoor(env).show(caller, proposalId);
  if (!p) return;
  logJob("decision", { companyId: caller.companyId, correlationId: p.correlationId, proposalId, operation: p.operation, status: p.status }); // how they signed is in the audit
  if (p.conversationId.startsWith(PROCESS)) await reviewed(env, p.conversationId);
  else if (p.conversationId.startsWith(VIA_APP) || p.conversationId.startsWith(VIA_PAGE)) await env.EVENTS.send({ kind: "expense", companyId: caller.companyId, memberId: p.requestedBy, proposalId, correlationId: p.correlationId });
  else await env.CLOSEBOOK_WORKER.getByName(conversationName(caller.companyId, p.conversationId)).decided(proposalId);
}

/** An AI app signed for this person. We can't see whether they were asked, so they hear of it by email. */
export async function tellSigner(env: Env, { companyId, memberId }: Caller, proposalId: string, out: Outcome): Promise<void> {
  if (out.status !== "APPROVED") return;
  await database(env.DATABASE_URL).tx(companyId, async (q) => {
    const [p] = await q<{ period: string }>("SELECT period FROM proposals WHERE proposal_id = $1", [proposalId]);
    const body = `${p!.period} was signed as you, from an AI app you connected. If this wasn't you, sign in, disconnect the app on your home page, and tell the shop's owner at once.`;
    await q("INSERT INTO outbox (company_id, message_id, to_member, kind, ref, body) VALUES ($1, $2, $3, 'signed', $4, $5) ON CONFLICT DO NOTHING", [companyId, `signed-${proposalId}`, memberId, proposalId, body]);
  });
  await wakeSender(env, companyId);
}
