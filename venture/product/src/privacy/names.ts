// Why: the filter misses one name in four, and half of those in capitals on a bank line. So an owner writes down the names
// that come up in their books, and code hides each of them wherever it stands, without guessing. The list goes to nobody.
import { z } from "zod";
import { database, type Query } from "../db.ts";
import { escape, fromElsewhere, page, signInFirst } from "../html.ts";
import { may } from "../roles.ts";
import { visitorOf } from "../tenant.ts";
import type { Span } from "./rules.ts";

export const MOST_NAMES = 200;
const Name = z.string().transform((s) => s.normalize("NFC").replace(/\s+/g, " ").trim()).pipe(z.string().min(2).max(60).regex(/\p{L}.*\p{L}/u));

/** Arabic letters that look the same and are typed with one of two keys, as in Urdu. */
const SAME: Record<string, string> = { ي: "[يیى]", ی: "[يیى]", ى: "[يیى]", ك: "[كک]", ک: "[كک]", ه: "[هہ]", ہ: "[هہ]" };
const pattern = (name: string) => [...name].map((c) => (c === " " ? "[\\s._-]+" : SAME[c] ?? c.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"))).join("");

/** Where these names stand, in capitals or not, as whole words. The longest first, so that a full name is one mark. */
export function byNames(text: string, names: readonly string[]): Span[] {
  if (!names.length) return [];
  const any = names.toSorted((a, b) => b.length - a.length).map(pattern).join("|");
  return [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${any})(?![\\p{L}\\p{M}\\p{N}])`, "giu"))].map((m) => ({ label: "private_person", start: m.index, end: m.index + m[0].length, score: 1 }));
}

const read = async (q: Query) => (await q<{ name: string }>("SELECT name FROM known_names ORDER BY name")).map((r) => r.name);
export const namesOf = (env: Env, companyId: string): Promise<string[]> => database(env.DATABASE_URL).tx(companyId, read);

const back = '<p><a href="/names">Back</a> · <a href="/">Home</a></p>';
export async function namesPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/names");
  if (visitor.kind !== "member" || !may(visitor.tenant.role, "manage_names")) return page(403, "Names to hide", "<p>Only the owner can do this.</p>");
  const { companyId, memberId } = visitor.tenant.caller;
  const db = database(env.DATABASE_URL);
  if (request.method === "GET") {
    const names = await db.tx(companyId, read);
    return page(200, "Names to hide", `<p>Write the names of people who come up in your books, such as staff and family. The AI then sees [PERSON_1] in their place, and your books keep the real name. We also look for names ourselves, but we miss some.</p>
<p>Write a name as it stands in your messages and on your bank statement. If you write it in two ways, add both. Capitals don't matter. <strong>Leave out names that are also a word you use,</strong> because that word would be hidden too. A name on a photo isn't hidden.</p>
<form method="post"><label>One name on each line <textarea name="names" rows="6" maxlength="6000" required></textarea></label><button>Add</button></form>
${names.length ? `<table>${names.map((n) => `<tr><td>${escape(n)}<td><form method="post"><input type="hidden" name="remove" value="${escape(n)}"><button>Take out</button></form>`).join("")}</table>` : "<p>None yet.</p>"}<p><a href="/">Home</a></p>`);
  }
  const form = await request.formData();
  const said = (n: string) => { const v = form.get(n); return typeof v === "string" ? v : ""; };
  if (said("remove")) {
    await db.tx(companyId, (q) => q("DELETE FROM known_names WHERE name = $1", [said("remove")]), memberId);
    return page(200, "Taken out", `<p>We don't keep it on this list any more.</p>${back}`);
  }
  const lines = said("names").split("\n").filter((l) => l.trim());
  const good = lines.map((l) => Name.safeParse(l));
  if (!lines.length || good.some((g) => !g.success)) return page(400, "Nothing was added", `<p>Write one name on each line, of 2 to 60 letters.</p>${back}`);
  const full = await db.tx(companyId, async (q) => {
    await q("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`names:${companyId}`]);
    const names = new Set([...(await read(q)), ...good.map((g) => g.data!)]);
    if (names.size > MOST_NAMES) return true;
    for (const g of good) await q("INSERT INTO known_names (company_id, name, added_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [companyId, g.data!, memberId]);
    return false;
  }, memberId);
  return full ? page(429, "Nothing was added", `<p>A shop can have ${MOST_NAMES} names. Take some out first.</p>${back}`) : page(200, "Added", `<p>The AI won't see ${lines.length === 1 ? "this name" : "these names"} from your next message on.</p>${back}`);
}
