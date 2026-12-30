// Why: which payments have a bill, and which don't. The owner sends a photo for one question, and the accountant looks at both lists.
import { answerQuestion } from "./closing/start.ts";
import { database } from "./db.ts";
import { openDoor } from "./doors.ts";
import { type Caller, PERIOD } from "./dsor/port.ts";
import { escape, page, signInFirst } from "./html.ts";
import { readReceipt } from "./receipts.ts";
import { visitorOf } from "./tenant.ts";

/** The owner's answer when the photo says it all. */
export const SENT = "I sent the bill";

/** Only money that went out has a bill, and only while its question waits. */
export async function billWanted(env: Env, { companyId }: Caller, questionId: string): Promise<boolean> {
  return (await database(env.DATABASE_URL).tx(companyId, (q) =>
    q("SELECT 1 FROM questions q JOIN bank_lines l ON l.bank_id = q.subject WHERE q.question_id = $1 AND q.status = 'waiting' AND q.bill IS NULL AND l.direction = 'out'", [questionId]))).length > 0;
}

/** Keeps the bill with its question, and answers it. The first photo wins. */
export async function takeBill(env: Env, caller: Caller, questionId: string, sha256: string, what: string): Promise<boolean> {
  const mine = await database(env.DATABASE_URL).tx(caller.companyId, (q) =>
    q("UPDATE questions SET bill = $1 WHERE question_id = $2 AND status = 'waiting' AND bill IS NULL RETURNING 1", [sha256, questionId]));
  return mine.length > 0 && (await answerQuestion(env, caller, questionId, what || SENT)).taken;
}

type Row = { question_id: string; date: string; amount: string; currency: string; reference: string; status: string; answer: string | null; bill: string | null };

export async function billsPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") return new Response("Not allowed", { status: 405 });
  const { pathname, search, searchParams } = new URL(request.url);
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst(pathname === "/bills" ? pathname + search : "/bills");
  if (visitor.kind !== "member") return page(403, "Bills", '<p>Open a shop first.</p><p><a href="/">Home</a></p>');
  const { caller } = visitor.tenant;
  const allowed = await openDoor(env).read(caller, "see_bills", async () => true);
  if (allowed.status !== "OK") return page(403, "Bills", `<p>${escape(allowed.reason)}.</p>`);
  const db = database(env.DATABASE_URL);

  if (pathname === "/bills/photo") {
    const [row] = await db.tx(caller.companyId, (q) => q<{ bill: string | null }>("SELECT bill FROM questions WHERE question_id = $1", [searchParams.get("q") ?? ""]));
    const file = row?.bill ? await readReceipt(env, caller.companyId, row.bill) : null;
    return file ?? page(404, "There is no such bill", '<p><a href="/bills">Bills</a></p>');
  }

  const asked = searchParams.get("month") ?? "";
  const month = PERIOD.test(asked) ? asked : new Date().toISOString().slice(0, 7);
  const rows = await db.tx(caller.companyId, (q) => q<Row>(
    `SELECT q.question_id, to_char(l.date, 'YYYY-MM-DD') AS date, l.amount::text AS amount, l.currency, l.reference, q.status, q.answer, q.bill
     FROM questions q JOIN bank_lines l ON l.bank_id = q.subject WHERE l.period = $1 AND l.direction = 'out' ORDER BY q.bill IS NOT NULL, l.date, q.question_id`, [month]));
  const missing = rows.filter((r) => !r.bill).length;
  const about = (r: Row) => r.bill ? `<a href="/bills/photo?q=${encodeURIComponent(r.question_id)}">See the bill</a>` : r.status === "waiting" ? "Asked, no answer yet" : "No bill";
  return page(200, `Bills for ${month}`, `<p>Payments we asked the owner about: ${rows.length}. Without a bill: ${missing}.</p>
${rows.length ? `<table><tr><th>Date<th>Amount<th>The bank calls it<th>Bill<th>The owner said</tr>${rows.map((r) => `<tr><td>${r.date}<td>${escape(`${r.amount} ${r.currency}`)}<td>${escape(r.reference)}<td>${about(r)}<td>${escape(r.answer ?? "")}</tr>`).join("")}</table>` : ""}
<form method="get"><label>Another month <input name="month" value="${escape(month)}"></label><button>Show</button></form><p><a href="/">Home</a></p>`);
}
