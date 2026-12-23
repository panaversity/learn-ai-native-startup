// Why: whoever asked must hear that a person decided, wherever that person did it.
import { conversationName, VIA_APP } from "../conversations.ts";
import { openDoor } from "../doors.ts";
import type { Outcome } from "../dsor/door.ts";
import type { Caller } from "../dsor/port.ts";
import { PROCESS } from "./case-file.ts";
import { reviewed } from "./start.ts";

/** Also after "already decided": if the first call failed before waking the worker, this one does. */
export async function afterDecision(env: Env, caller: Caller, proposalId: string, out: Outcome): Promise<void> {
  if (out.status === "DENIED" && out.code !== "ALREADY_DECIDED") return;
  const p = await openDoor(env).show(caller, proposalId);
  if (!p) return;
  if (p.conversationId.startsWith(PROCESS)) await reviewed(env, p.conversationId);
  else if (p.conversationId.startsWith(VIA_APP)) await env.EVENTS.send({ kind: "expense", companyId: caller.companyId, memberId: p.requestedBy, proposalId });
  else await env.CLOSEBOOK_WORKER.getByName(conversationName(caller.companyId, p.conversationId)).decided(proposalId);
}
