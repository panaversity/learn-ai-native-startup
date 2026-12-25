// Why: where a person of our own company sees what our workers handed over, and takes it. For our company only.
import { database } from "../db.ts";
import { openDoor } from "../doors.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "../html.ts";
import { may } from "../roles.ts";
import { visitorOf } from "../tenant.ts";

type Row = { ticket_id: string; kind: string; shop: string; level: string; why: string; worker: string; at: Date; due_at: Date | null; taken_by: string | null };
const when = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;

export async function deskPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/desk");
  // To everybody else there is no such page.
  if (visitor.kind !== "member" || !env.OUR_COMPANY || visitor.tenant.caller.companyId !== env.OUR_COMPANY) return new Response("Not found", { status: 404 });
  const { caller, role } = visitor.tenant;
  if (!may(role, "work_desk")) {
    await openDoor(env).refuse(caller, "work_desk", "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "The desk", "<p>Ask an owner.</p>");
  }
  const db = database(env.DATABASE_URL);
  if (request.method === "POST") {
    const sent = await request.formData();
    const [id, act] = [String(sent.get("id") ?? ""), String(sent.get("do") ?? "")];
    const changed = await db.tx(caller.companyId, (q) => act === "take" ? q("UPDATE tickets SET taken_at = now(), taken_by = $2 WHERE ticket_id = $1 AND taken_at IS NULL RETURNING 1", [id, caller.memberId])
      : act === "done" ? q("UPDATE tickets SET done_at = now() WHERE ticket_id = $1 AND taken_by = $2 AND done_at IS NULL RETURNING 1", [id, caller.memberId]) : Promise.resolve([]));
    return changed.length ? goTo("/desk") : page(409, "The desk", '<p>Somebody has it already, or it is done.</p><p><a href="/desk">Back</a></p>');
  }
  const rows = await db.tx(caller.companyId, (q) => q<Row>("SELECT ticket_id, kind, shop, level, why, worker, at, due_at, taken_by FROM tickets WHERE done_at IS NULL ORDER BY due_at NULLS LAST, at LIMIT 100"));
  const button = (r: Row, act: string, label: string) => `<form method="post"><input type="hidden" name="id" value="${escape(r.ticket_id)}"><input type="hidden" name="do" value="${act}"><button>${label}</button></form>`;
  return page(200, "The desk", `${rows.map((r) => `<h2>${escape(r.level)}, shop ${escape(r.shop)}</h2><p>${escape(r.why)}. Sorted by ${escape(r.worker)} on ${when(r.at)}. ${r.due_at ? `Take it before ${when(r.due_at)}.` : "It waits for the week's planning."}</p>
${!r.taken_by ? button(r, "take", "I have it") : r.taken_by === caller.memberId ? button(r, "done", "It is done") : "<p>Somebody has it.</p>"}`).join("") || "<p>Nothing waits for you.</p>"}
<p>The words of a report stay in the shop: <code>npm run feedback</code>.</p>`);
}
