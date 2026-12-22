// Why: the page behind an approval link. It shows what is stored, never the worker's own words for it.
import { PROCESS, reviewed } from "./closing/start.ts";
import { openDoor } from "./doors.ts";
import { conversationName, VIA_APP } from "./conversations.ts";
import type { Outcome, Proposal } from "./dsor/door.ts";
import { escape, fromElsewhere, page, signInFirst } from "./html.ts";
import { openLink } from "./links.ts";
import { visitorOf } from "./tenant.ts";

function render(p: Proposal): string {
  const { entries, openLines = [], receipt, closes } = p.payload.posting;
  const row = (cells: unknown[]) => `<tr>${cells.map((c) => `<td>${escape(c)}</td>`).join("")}</tr>`;
  return `<p>${closes ? `Closing ${escape(p.period)}` : "One expense"}. It needs you because: ${escape(p.reason)}.</p>
<table><tr><th>Date<th>Into<th>From<th>Amount<th>What</tr>${entries.map((e) => row([e.date, e.debit, e.credit, `${e.money.amount} ${e.money.currency}`, e.description])).join("")}</table>
${receipt ? `<p>Receipt: ${escape(receipt.supplier)}, ${escape(receipt.date)}, ${escape(receipt.money.amount)} ${escape(receipt.money.currency)}</p>` : ""}
${openLines.length ? `<h2>Still open</h2><table>${openLines.map((l) => row([l.bankId, l.why])).join("")}</table>` : ""}
<form method="post"><input type="hidden" name="payloadHash" value="${escape(p.payloadHash)}">
<label>Note<textarea name="note" maxlength="500"></textarea></label>
<button name="decision" value="approve">Approve</button><button name="decision" value="reject">Send back</button></form>`;
}

const STATUS: Record<string, number> = { EXPIRED: 410, ALREADY_DECIDED: 409, APPROVAL_MISMATCH: 409, EVIDENCE_STORE_UNAVAILABLE: 503 };

export async function approvalPage(request: Request, env: Env, token: string): Promise<Response> {
  const claims = await openLink(env.LINK_SECRET, token);
  // A link we didn't sign names no company we can trust, so there is no record to write it in.
  if (!claims) return page(403, "This link isn't valid", "<p>Ask for a new one.</p>");
  // The link says what to look at. Who is looking comes from the sign-in, and both must agree.
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst(new URL(request.url).pathname);
  const door = openDoor(env);
  const wrong = page(403, "This link is for someone else", "<p>Sign in as the person it was sent to, and open the shop it is about.</p>");
  if (visitor.kind !== "member" || visitor.tenant.caller.companyId !== claims.companyId) return wrong;
  const { caller } = visitor.tenant;
  if (caller.memberId !== claims.memberId) {
    await door.refuse(caller, "decide", "NOT_PERMITTED", "The approval link names another member");
    return wrong;
  }
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const p = await door.show(caller, claims.proposalId);

  if (request.method === "GET") {
    if (!p || p.reviewerId !== claims.memberId) return page(403, "This link isn't valid", "<p>Ask for a new one.</p>");
    if (p.status !== "PENDING" || Date.now() > p.expiresAt) return page(410, "There is nothing left to decide", `<p>Its status is ${escape(p.status)}.</p>`);
    return page(200, "Please check this", render(p));
  }
  if (request.method !== "POST") return new Response("Not allowed", { status: 405 });

  const form = await request.formData();
  const decision = form.get("decision");
  if (decision !== "approve" && decision !== "reject") return page(400, "Choose approve or send back", "");
  const out: Outcome = await door.decide(caller, claims.proposalId, decision, String(form.get("payloadHash")), String(form.get("note") ?? ""));
  // Also after "already decided": if the first call failed before waking the worker, this one does.
  if (p && (out.status !== "DENIED" || out.code === "ALREADY_DECIDED")) {
    if (p.conversationId.startsWith(PROCESS)) await reviewed(env, p.conversationId);
    else if (p.conversationId.startsWith(VIA_APP)) await env.EVENTS.send({ kind: "expense", companyId: claims.companyId, memberId: p.requestedBy, proposalId: p.proposalId });
    else await env.CLOSEBOOK_WORKER.getByName(conversationName(claims.companyId, p.conversationId)).decided(claims.proposalId);
  }
  if (out.status === "DENIED") return page(STATUS[out.code] ?? 403, "Nothing was changed", `<p>${escape(out.reason)}.</p>`);
  return page(200, decision === "approve" ? "Approved" : "Sent back", "<p>You can close this page.</p>");
}
