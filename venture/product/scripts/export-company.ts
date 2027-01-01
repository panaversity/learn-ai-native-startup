// Why: a shop gets its records before we delete ours. One CSV for each table, in a folder outside Git.
//   npm run export:company -- --company <ID> --to ~/closebook-exports
import { mkdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { noteAccess, US } from "../src/access-log.ts";
import { database } from "../src/db.ts";

const { values } = parseArgs({ options: { company: { type: "string" }, to: { type: "string" } } });
if (!values.company || !values.to || !process.env.DATABASE_URL) throw new Error("Say --company <ID> --to <a folder>, and set DATABASE_URL");
const to = resolve(values.to, values.company);
const repo = resolve(import.meta.dirname, "../../..");
if (!relative(repo, to).startsWith("..")) throw new Error("Choose a folder outside this repo: a shop's data never goes into Git");

// A cell that begins like a formula gets a quote in front, so that a spreadsheet doesn't run it.
const cell = (v: unknown) => { const s = v === null ? "" : v instanceof Date ? v.toISOString() : String(v); return `"${(/^[=+@\t\r]|^-(?![\d.]+$)/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
const QUERIES = {
  "entries.csv": "SELECT p.period, e.date::text, e.debit, e.credit, e.amount, e.currency, e.description, e.bank_id, e.document_id, e.undoes, e.idempotency_key, e.line_no FROM entries e JOIN postings p USING (company_id, idempotency_key) ORDER BY p.period, e.date, e.idempotency_key, e.line_no",
  "bank-lines.csv": "SELECT period, bank_id, date::text, amount, currency, direction, reference, is_reversal, account FROM bank_lines ORDER BY period, date, bank_id",
  "statements.csv": "SELECT period, opening, closing, currency, closed_at, parts FROM statements ORDER BY period",
  "open-documents.csv": "SELECT document_id, number, kind, open_amount, currency, expected_date::text, account FROM open_documents ORDER BY document_id",
  "receipts.csv": "SELECT date::text, supplier, amount, tax, currency, sha256 AS photo FROM receipts ORDER BY date",
  "accounts.csv": "SELECT code, name, kind FROM accounts ORDER BY code",
};
mkdirSync(to, { recursive: true, mode: 0o700 });
await database(process.env.DATABASE_URL).tx(values.company, async (q) => {
  if (!(await q("SELECT 1 FROM companies")).length) throw new Error("There is no such company");
  await noteAccess(q, values.company!, US, "exported"); // in the same transaction: no copy without a line
  for (const [file, sql] of Object.entries(QUERIES)) {
    const rows = await q(sql);
    const head = Object.keys(rows[0] ?? {});
    writeFileSync(join(to, file), [head.map(cell).join(","), ...rows.map((r) => head.map((h) => cell(r[h])).join(","))].join("\r\n"), { mode: 0o600 });
    console.log(`${file}: ${rows.length} rows`);
  }
});
console.log(`\nIn ${to}. The photos aren't in it: docs/deletion.md. Give it to the owner in a safe way, and then delete this folder.`);
