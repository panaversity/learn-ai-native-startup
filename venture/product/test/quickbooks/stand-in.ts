// Why: QuickBooks Online as we understand it, in memory. The AI wrote it from what is known of their API. It wasn't
// compared with the real one, so a pass here says that our side is right, and not that theirs answers like this.
import { env } from "cloudflare:workers";
import { net } from "../../src/dsor/quickbooks/client.ts";
import { keepTokens } from "../../src/platform/connections.ts";
import type { Shop } from "../seed.ts";

type Row = Record<string, any>;
type Company = { rows: Record<string, Row[]>; seen: Map<string, Row>; access: string; refresh: string };
const companies = new Map<string, Company>();
const codes = new Map<string, string>();
let next = crypto.getRandomValues(new Uint32Array(1))[0]!; // test files share one database, and a company of theirs may be connected once
export const calls: { method: string; realm: string; path: string; body?: Row }[] = [];
/** What goes wrong next. "after": it was posted, and we never hear so. */
export const trouble: { posts: ("after" | "before" | "refuse" | "busy")[]; expired: boolean } = { posts: [], expired: false };
const TYPES: Record<string, [string, string?]> = { bank: ["Bank", "Checking"], cash: ["Bank", "CashOnHand"], income: ["Income"], expense: ["Expense"], owner: ["Equity"], other: ["Other Current Asset"] };
const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

/** Puts a shop's accounts and invoices into a QuickBooks company of its own, and connects it. */
export async function theirs(shop: Shop, realm = String(900_000 + (next += 1))): Promise<string> {
  const receivable = new Set(shop.documents.map((d) => d.account));
  companies.set(realm, {
    seen: new Map(), access: crypto.randomUUID(), refresh: crypto.randomUUID(),
    rows: {
      Account: shop.accounts.map((a) => ({ Id: a.code, Name: a.name, FullyQualifiedName: a.name, Active: true, AccountType: receivable.has(a.code) ? "Accounts Receivable" : TYPES[a.kind]![0], AccountSubType: TYPES[a.kind]![1] })),
      Invoice: shop.documents.filter((d) => d.kind === "invoice").map((d) => ({ Id: d.id, DocNumber: d.number, TxnDate: d.expectedDate, DueDate: d.expectedDate, Balance: Number(d.open.amount), CurrencyRef: { value: d.open.currency }, CustomerRef: { value: "7", name: "A made-up customer" } })),
      JournalEntry: [], Preferences: [{ AccountingInfoPrefs: {} }], Other: [],
    },
  });
  const kept = await keepTokens(env, shop.companyId, "olive", "quickbooks", { account: realm, access: companies.get(realm)!.access, refresh: companies.get(realm)!.refresh, until: Date.now() + 3_600_000 });
  if (!kept) throw new Error("The test gave two shops one QuickBooks company");
  return realm;
}
export const at = (realm: string) => companies.get(realm)!;
export const codeFor = (realm: string) => { const code = crypto.randomUUID(); codes.set(code, realm); return code; };

function select(c: Company, text: string): Response {
  const m = /^select \* from (\w+)(?: where (.+?))? startposition (\d+) maxresults (\d+)$/.exec(text);
  if (!m) return json({ Fault: {} }, 400);
  const ok = (r: Row) => (m[2] ?? "").split(" and ").filter(Boolean).every((part) => {
    if (part === "Active in (true, false)") return true;
    if (part === "Active = true") return r.Active;
    const many = /^Id in \((.+)\)$/.exec(part);
    if (many) return many[1]!.split(", ").includes(`'${r.Id}'`);
    const [, field, op, value] = /^(\w+) (=|>=|<=|>) '(.*)'$/.exec(part)!;
    return op === "=" ? r[field!] === value : op === ">=" ? r[field!] >= value! : op === "<=" ? r[field!] <= value! : r[field!] > Number(value);
  });
  // An account that is no longer active is left out unless it is asked for, as theirs does.
  const found = (c.rows[m[1]!] ?? []).filter(ok);
  return json({ QueryResponse: found.length ? { [m[1]!]: structuredClone(found.slice(Number(m[3]) - 1, Number(m[3]) - 1 + Number(m[4]))) } : {} });
}
const cell = (value = "", id?: string) => ({ value, ...(id && { id }) });
function journal(c: Company, q: URLSearchParams): Response {
  const keys = q.get("columns")!.split(",");
  const name = (id: string) => c.rows.Account!.find((a) => a.Id === id)!.FullyQualifiedName as string;
  const rows = [...c.rows.JournalEntry!.map((j) => ({ ...j, type: "Journal Entry" })), ...c.rows.Other!].filter((t: Row) => t.TxnDate >= q.get("start_date")! && t.TxnDate <= q.get("end_date")!).flatMap((t: Row) => [
    ...t.Line.map((l: Row, i: number) => {
      const d = l.JournalEntryLineDetail;
      const put: Row = { tx_date: cell(i ? "" : t.TxnDate), txn_type: cell(i ? "" : t.type, i ? undefined : t.Id), memo: cell(l.Description), name: cell(l.party), account_name: cell(name(d.AccountRef.value)), debt_amt: cell(d.PostingType === "Debit" ? l.Amount.toFixed(2) : ""), credit_amt: cell(d.PostingType === "Credit" ? l.Amount.toFixed(2) : "") };
      return { type: "Data", ColData: keys.map((k) => put[k] ?? cell()) };
    }),
    { type: "Section", Summary: { ColData: keys.map(() => cell()) } },
  ]);
  return json({ Columns: { Column: keys.map((k) => ({ ColTitle: k, ColType: k === "debt_amt" ? "Money" : k, MetaData: [{ Name: "ColKey", Value: k }] })) }, Rows: rows.length ? { Row: rows } : {} });
}

net.wait = async () => {};
net.fetch = async (address, init) => {
  const url = new URL(address);
  const body = init.body ? String(init.body) : "";
  if (url.host === "oauth.platform.intuit.com") {
    const form = new URLSearchParams(body);
    const realm = form.get("code") ? codes.get(form.get("code")!) : [...companies].find(([, c]) => c.refresh === form.get("refresh_token"))?.[0];
    calls.push({ method: "TOKENS", realm: realm ?? "", path: form.get("grant_type")! });
    if (!realm) return json({ error: "invalid_grant" }, 400);
    const c = at(realm);
    c.access = crypto.randomUUID(); c.refresh = crypto.randomUUID(); // the one before works no more
    return json({ access_token: c.access, refresh_token: c.refresh, expires_in: 3600 });
  }
  if (url.host === "developer.api.intuit.com") { calls.push({ method: "REVOKE", realm: "", path: "" }); return json({}); }
  const [, realm, path] = /^\/v3\/company\/(\d+)\/(.+)$/.exec(url.pathname) ?? [];
  if (url.host !== "sandbox-quickbooks.api.intuit.com" || !realm || !path) throw new Error(`Nothing may be sent to ${url.host}`);
  const c = companies.get(realm)!;
  calls.push({ method: init.method!, realm, path, ...(body && { body: JSON.parse(body) }) });
  if (trouble.expired) { trouble.expired = false; c.access = crypto.randomUUID(); }
  if ((init.headers as Record<string, string>).authorization !== `Bearer ${c.access}`) return json({}, 401); // also another company's
  if (path === "query") return select(c, url.searchParams.get("query")!);
  if (path === "reports/JournalReport") return journal(c, url.searchParams);
  const what = trouble.posts.shift();
  if (what === "busy") return json({}, 429, { "retry-after": "1" });
  if (what === "refuse") return json({ Fault: { Error: [{ Message: "A made-up customer isn't active" }] } }, 400);
  if (what === "before") throw new Error("timeout");
  const request = url.searchParams.get("requestid")!;
  if (request.length > 50 || JSON.parse(body).DocNumber.length > 21) return json({}, 400);
  if (!c.seen.has(request)) {
    const entry = { ...JSON.parse(body), Id: String(next += 1) };
    const sum = (side: string) => entry.Line.reduce((n: number, l: Row) => n + (l.JournalEntryLineDetail.PostingType === side ? Math.round(l.Amount * 100) : 0), 0);
    const needs = entry.Line.some((l: Row) => c.rows.Account!.find((a) => a.Id === l.JournalEntryLineDetail.AccountRef.value)?.AccountType === "Accounts Receivable" && !l.JournalEntryLineDetail.Entity);
    if (sum("Debit") !== sum("Credit") || needs) return json({ Fault: {} }, 400);
    c.rows.JournalEntry!.push(entry);
    c.seen.set(request, entry);
  }
  if (what === "after") throw new Error("timeout");
  return json({ JournalEntry: c.seen.get(request) });
};
