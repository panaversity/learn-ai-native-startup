// Why: where an owner or their accountant brings in the shop's own papers, such as an expense policy, and takes them out again.
import { database } from "../db.ts";
import { escape, fromElsewhere, page, signInFirst } from "../html.ts";
import { fingerprint } from "../receipts.ts";
import { may } from "../roles.ts";
import { visitorOf } from "../tenant.ts";
import { startReading } from "./read-document.ts";

const MAX_LETTERS = 200_000;
const MAX_DOCUMENTS = 50;
const back = '<p><a href="/documents">Back</a> · <a href="/">Home</a></p>';
const STATUS: Record<string, string> = { waiting: "Being read", ready: "Can be searched", failed: "Couldn't be read. Add it again" };

export async function documentsPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/documents");
  if (visitor.kind !== "member" || !may(visitor.tenant.role, "manage_documents")) return page(403, "Documents", "<p>Only the owner and the accountant can do this.</p>");
  const { companyId, memberId } = visitor.tenant.caller;
  const db = database(env.DATABASE_URL);
  if (request.method === "GET") {
    const all = await db.tx(companyId, (q) => q<{ document_id: string; name: string; status: string; day: string }>("SELECT document_id, name, status, to_char(added_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day FROM documents ORDER BY name, added_at"));
    return page(200, "Documents", `<p>Papers with your shop's own rules, such as an expense policy or what your accountant decided. We quote them, with the line, when you ask.</p>
<form method="post" enctype="multipart/form-data"><label>Its name <input name="name" maxlength="100" required></label><label>A text file <input type="file" name="file" accept=".txt,.md,text/plain,text/markdown"></label><label>Or paste the text <textarea name="text" rows="6"></textarea></label><button>Add</button></form>
${all.length ? `<table>${all.map((d) => `<tr><td>${escape(d.name)}<td>${d.day}<td>${STATUS[d.status]}<td><form method="post"><input type="hidden" name="remove" value="${escape(d.document_id)}"><button>Take out</button></form>`).join("")}</table>` : "<p>None yet.</p>"}<p><a href="/">Home</a></p>`);
  }
  const form = await request.formData();
  const said = (n: string) => { const v = form.get(n); return typeof v === "string" ? v : ""; };
  if (said("remove")) {
    await db.tx(companyId, (q) => q("DELETE FROM documents WHERE document_id = $1", [said("remove")]), memberId); // its passages go with it
    return page(200, "Taken out", `<p>It isn't searched any more, and we don't keep it.</p>${back}`);
  }
  const file = form.get("file");
  let text = said("text");
  if (file && typeof file !== "string" && file.size) try { text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()); } catch { text = ""; }
  const name = said("name").trim().slice(0, 100);
  // Postgres can't keep a zero byte, and a text has none.
  if (!name || !text.trim() || text.length > MAX_LETTERS || text.includes("\0")) return page(400, "Nothing was added", `<p>Give it a name, and a plain text of up to ${MAX_LETTERS.toLocaleString("en")} letters. We can't read PDF or Word files yet: paste their text.</p>${back}`);
  const documentId = await fingerprint(new TextEncoder().encode(`${name}\n${text}`));
  const taken = await db.tx(companyId, async (q) => {
    if ((await q("SELECT 1 FROM documents WHERE document_id <> $1", [documentId])).length >= MAX_DOCUMENTS) return "full";
    const [now] = await q<{ status: string }>("SELECT status FROM documents WHERE document_id = $1", [documentId]);
    if (now && now.status !== "failed") return "there";
    await q("INSERT INTO documents (company_id, document_id, name, body, added_by) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (company_id, document_id) DO UPDATE SET status = 'waiting'", [companyId, documentId, name, text, memberId]);
    return "new";
  });
  if (taken === "full") return page(429, "Nothing was added", `<p>A shop can have ${MAX_DOCUMENTS} documents. Take one out first.</p>${back}`);
  if (taken === "new") await startReading(env, { companyId, documentId });
  return page(200, taken === "new" ? "We are reading it" : "We have it already", `<p>${taken === "new" ? "It can be searched in a minute or two." : "It is the same text."}</p>${back}`);
}
