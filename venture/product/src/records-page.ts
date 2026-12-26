// Why: where an owner brings in a month from the bank and the old system, and takes back a wrong expense.
// Both go through the door and wait for the accountant. This page changes nothing by itself.
import { z } from "zod";
import { UNPAID } from "./billing/plans.ts";
import { leaveApproval, wakeSender } from "./channels/send.ts";
import { VIA_PAGE } from "./conversations.ts";
import { database } from "./db.ts";
import { openDoor } from "./doors.ts";
import type { Operation } from "./dsor/operations.ts";
import { type BookedEntry, type Caller, PERIOD } from "./dsor/port.ts";
import { escape, fromElsewhere, page, signInFirst } from "./html.ts";
import { type Files, readRecords, TEMPLATES } from "./import/records.ts";
import { fingerprint, keepFile } from "./receipts.ts";
import { may } from "./roles.ts";
import { type Tenant, unpaid, visitorOf } from "./tenant.ts";

const MAX_BYTES = 900_000;
const NAMES = ["bank", "accounts", "documents"] as const;
const back = '<p><a href="/records">Back</a> · <a href="/">Home</a></p>';
const LABELS = { bank: "Bank lines", accounts: "Accounts from your old system", documents: "Papers: unpaid invoices and bills" };

const importForm = (problems: string[] = [], was: Record<string, string> = {}) => `${problems.length ? `<h2>Nothing came in</h2><ul>${problems.map((p) => `<li>${escape(p)}</li>`).join("")}</ul><p>Correct the file, and choose all files again.</p>` : ""}
<form method="post" action="/records" enctype="multipart/form-data">
${[["period", "Month, such as 2026-11"], ["opening", "Balance at its start, as on the bank statement"], ["closing", "Balance at its end"]].map(([n, l]) => `<label>${l} <input name="${n}" value="${escape(was[n!] ?? "")}"${n === "period" ? " required" : ""}></label>`).join("")}
${NAMES.map((n) => `<label>${LABELS[n]} <input type="file" name="${n}" accept=".csv,text/csv"></label><details><summary>What it looks like</summary><pre>${escape(TEMPLATES[n])}</pre></details>`).join("")}
<button>Send to your accountant</button></form>`;

async function show(env: Env, { caller }: Tenant, month: string): Promise<Response> {
  const out = await openDoor(env).read(caller, "undo_expense", (books) => books.listBooked(caller, month));
  if (out.status !== "OK") return page(403, "Records", `<p>${escape(out.reason)}.</p>${back}`);
  const undone = new Set(out.value.map((e) => e.undoes));
  const row = (e: BookedEntry) => `<tr><td>${escape(e.date)}<td>${escape(e.description)}<td>${escape(`${e.money.amount} ${e.money.currency}`)}<td>${undone.has(e.id) ? "Taken back" : `<form method="post" action="/records/undo"><input type="hidden" name="period" value="${escape(month)}"><input type="hidden" name="entry" value="${escape(e.id)}"><label>What is wrong? <input name="why" maxlength="200" required></label><button>Take back</button></form>`}`;
  const expenses = out.value.filter((e) => e.supplier && !e.bankId);
  return page(200, "Records", `<p>Bring in one month at a time. Your accountant checks it before it counts.</p>${importForm()}
<h2>Expenses recorded in ${escape(month)}</h2><form method="get"><label>Another month <input name="month" value="${escape(month)}"></label><button>Show</button></form>
${expenses.length ? `<table>${expenses.map(row).join("")}</table>` : "<p>None.</p>"}<p><a href="/">Home</a></p>`);
}

/** Asks the accountant through the door. The same request again finds the first, unless that one ended without being done. */
async function ask(env: Env, caller: Caller, operation: Operation, input: unknown, about: string, correlationId?: string): Promise<Response> {
  const base = `${operation}:${about}:`;
  const ended = await database(env.DATABASE_URL).tx(caller.companyId, (q) => q("SELECT 1 FROM proposals WHERE starts_with(idempotency_key, $1) AND status IN ('REJECTED', 'EXPIRED', 'INVALIDATED', 'FAILED')", [base]));
  const out = await openDoor(env).propose(caller, operation, input, `${base}${ended.length}`, { conversationId: `${VIA_PAGE}${operation}`, ...(correlationId && { correlationId }) });
  if (out.status === "DENIED") return page(out.code === "NOT_PERMITTED" ? 403 : out.code === "EVIDENCE_STORE_UNAVAILABLE" ? 503 : 409, "Nothing was changed", `<p>${escape(out.code === "NO_REVIEWER" ? "Invite your accountant first, as a reviewer, on your home page. Someone else must check this" : out.reason)}.</p>${back}`);
  if (out.status !== "PENDING") return page(200, "This was done before", `<p>Its status is ${escape(out.status)}.</p>${back}`);
  await leaveApproval(env, caller.companyId, out);
  await wakeSender(env, caller.companyId);
  return page(200, "Sent to your accountant", `<p>They get a message with a link. Nothing changes in your books before they agree, and then we tell you.</p>${back}`);
}

async function bringIn(env: Env, tenant: Tenant, form: FormData): Promise<Response> {
  const { caller, currency } = tenant;
  const said = (name: string) => { const v = form.get(name); return typeof v === "string" ? v.trim().slice(0, 40) : ""; };
  const was = { period: said("period"), opening: said("opening"), closing: said("closing") };
  const refuse = async (problems: string[]) => {
    // Where it went wrong, and not the words, which can hold a customer's name.
    await openDoor(env).refuse(caller, "import_records", "INVALID_INPUT", problems.map((p) => p.split(":")[0]).join("; ").slice(0, 300));
    return page(400, "Records", `${importForm(problems, was)}${back}`);
  };
  const files: Files = {};
  const kept: { name: (typeof NAMES)[number]; sha256: string; bytes: Uint8Array }[] = [];
  for (const name of NAMES) {
    const file = form.get(name);
    if (!file || typeof file === "string" || file.size === 0) continue;
    if (file.size > MAX_BYTES) return refuse([`${name}: the file is larger than 900 KB`]);
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      files[name] = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return refuse([`${name}: save the file as CSV in UTF-8`]);
    }
    kept.push({ name, sha256: await fingerprint(bytes), bytes });
  }
  const known = await openDoor(env).read(caller, "import_records", (books) => books.listAccounts(caller));
  if (known.status !== "OK") return page(403, "Nothing was changed", `<p>${escape(known.reason)}.</p>${back}`);
  const key = await fingerprint(new TextEncoder().encode(JSON.stringify([was, kept.map((k) => [k.name, k.sha256])])));
  const before = await database(env.DATABASE_URL).tx(caller.companyId, (q) => q("SELECT 1 FROM proposals WHERE starts_with(idempotency_key, $1) AND status = 'COMMITTED'", [`import_records:${key}:`]));
  if (before.length) return page(200, "This was done before", `<p>These records are in your books already.</p>${back}`);
  const read = readRecords(files, { ...was, currency }, known.value.filter((a) => a.kind !== "bank" && a.kind !== "cash").map((a) => a.code));
  if ("problems" in read) return refuse(read.problems);
  for (const f of kept) await keepFile(env, caller.companyId, f.sha256, f.bytes);
  return ask(env, caller, "import_records", { ...read.records, files: kept.map(({ name, sha256 }) => ({ name, sha256 })) }, key);
}

const Undo = z.object({ period: z.string().regex(PERIOD), entry: z.string().min(1).max(300), why: z.string().trim().min(1).max(200) });

export async function recordsPage(request: Request, env: Env): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  if (request.method !== "POST" && (request.method !== "GET" || pathname !== "/records")) return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/records");
  if (visitor.kind !== "member") return page(403, "Records", '<p>Open a shop first.</p><p><a href="/">Home</a></p>');
  const { tenant } = visitor;
  const action = pathname === "/records" ? "import_records" : "undo_expense";
  if (!may(tenant.role, action)) {
    await openDoor(env).refuse(tenant.caller, action, "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "Records", `<p>Only an owner can do this.</p><p><a href="/">Home</a></p>`);
  }
  if (request.method === "GET") {
    const month = searchParams.get("month") ?? "";
    return show(env, tenant, PERIOD.test(month) ? month : new Date().toISOString().slice(0, 7));
  }
  const form = await request.formData();
  if (await unpaid(env, tenant.caller.companyId, action)) {
    await openDoor(env).refuse(tenant.caller, action, ...UNPAID);
    return page(402, "Nothing was brought in", `<p>${UNPAID[1]}. <a href="/billing">Choose a plan</a></p>`);
  }
  if (action === "import_records") return bringIn(env, tenant, form);
  const undo = Undo.safeParse(Object.fromEntries(form));
  if (!undo.success) return page(400, "Nothing was changed", `<p>Say which expense, and what is wrong with it.</p>${back}`);
  const { period, entry: entryId, why } = undo.data;
  // It belongs to the job that recorded the expense, so that the week's report counts that job as corrected.
  const [job] = await database(env.DATABASE_URL).tx(tenant.caller.companyId, (q) => q<{ correlation_id: string }>("SELECT correlation_id FROM proposals WHERE idempotency_key = $1", [entryId.replace(/:\d+$/, "")]));
  return ask(env, tenant.caller, "undo_expense", { period, entryId, why }, await fingerprint(new TextEncoder().encode(entryId)), job?.correlation_id);
}
