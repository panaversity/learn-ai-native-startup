// Why: how a click on the screen signs a month. The ticket goes to the screen only, in a part of the answer that AI
// apps should keep from the model. It names one person, one proposal and exactly what was shown. Whether the app keeps
// it is up to the app, so only one that this person let sign gets a ticket at all.
import { MAY_NOT_SIGN } from "../app-rights.ts";
import { afterDecision, tellSigner } from "../closing/decided.ts";
import { openDoor } from "../doors.ts";
import type { Outcome, Proposal } from "../dsor/door.ts";
import type { Caller } from "../dsor/port.ts";
import { openTicket, signLink } from "../links.ts";

const TICKET_MS = 30 * 60_000;

export type Decision = { proposalId: string; decision: "approve" | "reject"; note: string; ticket: string; minutes?: number | null | undefined };
export type Screen = { ticket(p: Proposal): Promise<string>; decide(d: Decision): Promise<Outcome> };

export const screenOf = (env: Env, caller: Caller, maySign: boolean): Screen => ({
  ticket: ({ proposalId, payloadHash }) => signLink(env.LINK_SECRET, { companyId: caller.companyId, memberId: caller.memberId, proposalId, payloadHash, ticketUntil: Date.now() + TICKET_MS }),

  async decide({ proposalId, decision, note, ticket, minutes }) {
    const door = openDoor(env);
    if (!maySign) return door.refuse(caller, "decide", ...MAY_NOT_SIGN);
    const t = await openTicket(env.LINK_SECRET, ticket);
    if (!t || t.companyId !== caller.companyId || t.memberId !== caller.memberId || t.proposalId !== proposalId) return door.refuse(caller, "decide", "NOT_FROM_SCREEN", "This didn't come from the review screen of this person");
    if (Date.now() > t.ticketUntil) return door.refuse(caller, "decide", "SCREEN_TOO_OLD", "The screen was open for too long");
    // The only place that makes a "screen" caller. The door checks the role, the person and the exact content again.
    const out = await door.decide({ ...caller, via: "screen" }, proposalId, decision, t.payloadHash, note, minutes ?? null);
    await tellSigner(env, caller, proposalId, out);
    await afterDecision(env, caller, proposalId, out);
    return out;
  },
});
