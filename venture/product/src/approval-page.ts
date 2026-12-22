// Why: the page behind an approval link. It shows what is stored, never the worker's own words for it.
import { PROCESS, reviewed } from "./closing/start.ts";
import { openDoor } from "./doors.ts";
import { conversationName } from "./closebook-worker.ts";
import type { Outcome, Proposal } from "./dsor/door.ts";
import type { Caller } from "./dsor/port.ts";
import { openLink } from "./links.ts";

const HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer", // the link itself is the key, so it mustn't travel to other sites
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};
const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (status: number, title: string, body: string) =>
  new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title>
<style>body{font:16px/1.5 system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem}td,th{text-align:left;padding:.4rem .6rem .4rem 0;border-bottom:1px solid #ccc}textarea{width:100%}button{font:inherit;padding:.6rem 1.2rem;margin:.5rem .5rem 0 0}</style>
<h1>${escape(title)}</h1>${body}</html>`, { status, headers: HEADERS });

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
  // Until step 20 adds sign-in, whoever holds the link acts as the person it names.
  const caller: Caller = { companyId: claims.companyId, memberId: claims.memberId, via: "direct" };
  const door = openDoor(env);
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
    else await env.CLOSEBOOK_WORKER.getByName(conversationName(claims.companyId, p.conversationId)).decided(claims.proposalId);
  }
  if (out.status === "DENIED") return page(STATUS[out.code] ?? 403, "Nothing was changed", `<p>${escape(out.reason)}.</p>`);
  return page(200, decision === "approve" ? "Approved" : "Sent back", "<p>You can close this page.</p>");
}
