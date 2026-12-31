// Why: which payments have a bill, and which don't. The owner sends a photo for one question, and the accountant looks at both lists.
import { answerQuestion } from "./closing/start.ts";
import { database } from "./db.ts";
import { openDoor } from "./doors.ts";
import { BANK, type Caller, PERIOD } from "./dsor/port.ts";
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

/** Expenses told in the chat: booked before the close, so their photo is the only thing the accountant can check them against. */
type Told = { date: string; what: string; amount: string; currency: string; paid_from: string; sha256: string; recorded: string | null };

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
    const expense = searchParams.get("r");
    if (expense !== null) {
      const known = await db.tx(caller.companyId, (q) => q("SELECT 1 FROM proposals WHERE operation = 'record_expense' AND status = 'COMMITTED' AND payload #>> '{posting,receipt,sha256}' = $1", [expense]));
      return (known.length > 0 ? await readReceipt(env, caller.companyId, expense) : null) ?? page(404, "There is no such bill", '<p><a href="/bills">Bills</a></p>');
    }
    const [row] = await db.tx(caller.companyId, (q) => q<{ bill: string | null }>("SELECT bill FROM questions WHERE question_id = $1", [searchParams.get("q") ?? ""]));
    const file = row?.bill ? await readReceipt(env, caller.companyId, row.bill) : null;
    return file ?? page(404, "There is no such bill", '<p><a href="/bills">Bills</a></p>');
  }

  const asked = searchParams.get("month") ?? "";
  const month = PERIOD.test(asked) ? asked : new Date().toISOString().slice(0, 7);
  const rows = await db.tx(caller.companyId, (q) => q<Row>(
    `SELECT q.question_id, to_char(l.date, 'YYYY-MM-DD') AS date, l.amount::text AS amount, l.currency, l.reference || CASE WHEN l.account <> '${BANK}' THEN ' (' || l.account || ')' ELSE '' END AS reference, q.status, q.answer, q.bill
     FROM questions q JOIN bank_lines l ON l.bank_id = q.subject WHERE l.period = $1 AND l.direction = 'out' ORDER BY q.bill IS NOT NULL, l.date, q.question_id`, [month]));
  const told = await db.tx(caller.companyId, (q) => q<Told>(
    `SELECT e->>'date' AS date, e->>'description' AS what, e #>> '{money,amount}' AS amount, e #>> '{money,currency}' AS currency, coalesce(a.name, e->>'credit') AS paid_from,
            p.payload #>> '{posting,receipt,sha256}' AS sha256, to_char(t.posted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS recorded
     FROM proposals p CROSS JOIN LATERAL jsonb_array_elements(p.payload #> '{posting,entries}') e
     LEFT JOIN accounts a ON a.company_id = p.company_id AND a.code = e->>'credit'
     LEFT JOIN postings t ON t.company_id = p.company_id AND t.idempotency_key = p.idempotency_key
     WHERE p.operation = 'record_expense' AND p.status = 'COMMITTED' AND p.period = $1 ORDER BY 1, 2`, [month]));
  const missing = rows.filter((r) => !r.bill).length;
  const about = (r: Row) => r.bill ? `<a href="/bills/photo?q=${encodeURIComponent(r.question_id)}">See the bill</a>` : r.status === "waiting" ? "Asked, no answer yet" : "No bill";
  return page(200, `Bills for ${month}`, `<p>Payments we asked the owner about: ${rows.length}. Without a bill: ${missing}.</p>
${rows.length ? `<table><tr><th>Date<th>Amount<th>The bank calls it<th>Bill<th>The owner said</tr>${rows.map((r) => `<tr><td>${r.date}<td>${escape(`${r.amount} ${r.currency}`)}<td>${escape(r.reference)}<td>${about(r)}<td>${escape(r.answer ?? "")}</tr>`).join("")}</table>` : ""}
<h2>Expenses recorded in the chat: ${told.length}</h2><p>These went into the books before the close. Look at the photo: is it a real bill, for this shop, for this amount?</p>
${told.length ? `<table><tr><th>Date<th>What<th>Amount<th>Paid from<th>Recorded (UTC)<th>Bill</tr>${told.map((t) => `<tr><td>${escape(t.date)}<td>${escape(t.what)}<td>${escape(`${t.amount} ${t.currency}`)}<td>${escape(t.paid_from)}<td>${escape(t.recorded ?? "")}<td><a href="/bills/photo?r=${encodeURIComponent(t.sha256)}">See the bill</a></tr>`).join("")}</table>` : ""}
<form method="get"><label>Another month <input name="month" value="${escape(month)}"></label><button>Show</button></form><p><a href="/">Home</a></p>`);
}
