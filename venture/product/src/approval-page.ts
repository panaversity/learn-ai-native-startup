// Why: the page behind an approval link. It shows what is stored, never the worker's own words for it.
import { afterDecision } from "./closing/decided.ts";
import { openDoor } from "./doors.ts";
import type { Outcome } from "./dsor/door.ts";
import { escape, fromElsewhere, page, signInFirst } from "./html.ts";
import { openLink } from "./links.ts";
import { approvalHtml } from "./screens/page.tsx";
import { approvalView } from "./screens/view.ts";
import { visitorOf } from "./tenant.ts";
import { minutesFrom } from "./usage.ts";

/** The founder's decision of 2026-12-31. A sign-in lasts days, and a laptop left open may not sign. An hour covers one sitting with many shops. */
const FRESH_MS = 60 * 60_000;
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
  const fresh = Date.now() - visitor.signedInAt < FRESH_MS;
  const again = `<p><strong>To approve, we first ask for a new code,</strong> because you signed in more than an hour ago. <a href="/sign-in?next=${encodeURIComponent(new URL(request.url).pathname)}">Get a code</a>. Sending it back needs none.</p>`;

  if (request.method === "GET") {
    if (!p || p.reviewerId !== claims.memberId) return page(403, "This link isn't valid", "<p>Ask for a new one.</p>");
    if (p.status !== "PENDING" || Date.now() > p.expiresAt) return page(410, "There is nothing left to decide", `<p>Its status is ${escape(p.status)}.</p>`);
    const view = await door.read(caller, "review_close", (books) => approvalView(books, caller, p));
    if (view.status !== "OK") return wrong;
    return page(200, view.value.title, `${fresh ? "" : again}${p.operation === "close_month" ? `<p><a href="/bills?month=${escape(p.payload.posting.period)}">The bills of ${escape(p.payload.posting.period)}</a></p>` : ""}${approvalHtml(view.value, p.payloadHash)}`);
  }
  if (request.method !== "POST") return new Response("Not allowed", { status: 405 });

  const form = await request.formData();
  const decision = form.get("decision");
  if (decision !== "approve" && decision !== "reject") return page(400, "Choose approve or send back", "");
  if (decision === "approve" && !fresh) {
    await door.refuse(caller, "decide", "SIGN_IN_TOO_OLD", "Approving needs a sign-in from the last hour");
    return page(403, "Nothing was signed", again);
  }
  const out: Outcome = await door.decide(caller, claims.proposalId, decision, String(form.get("payloadHash")), String(form.get("note") ?? ""), minutesFrom(form.get("minutes")));
  if (p) await afterDecision(env, caller, claims.proposalId, out);
  if (out.status === "DENIED") return page(STATUS[out.code] ?? 403, "Nothing was changed", `<p>${escape(out.reason)}.</p>`);
  return page(200, decision === "approve" ? "Approved" : "Sent back", "<p>You can close this page.</p>");
}
