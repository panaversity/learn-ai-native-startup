// Why: a backup counts only once it was restored and looked at. This compares a restored database with what was true then.
//   npm run check:restore -- --take before.json      at the moment you will go back to. It keeps counts and fingerprints, and no record
//   npm run check:restore -- --compare before.json   with OWNER_URL of the restored database
// OWNER_URL is the login of the tables' owner. It only reads.
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { Client } from "pg";

const { values } = parseArgs({ options: { take: { type: "string" }, compare: { type: "string" } } });
if (!process.env.OWNER_URL || Boolean(values.take) === Boolean(values.compare)) throw new Error("Set OWNER_URL, and say --take <file> or --compare <file>");
const db = new Client({ connectionString: process.env.OWNER_URL });
await db.connect();
const all = async <T>(sql: string) => (await db.query(sql)).rows as T[];
await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"); // everything at one moment

type Seen = { at: string; tables: Record<string, number>; months: Record<string, string> };
const seen: Seen = { at: (await all<{ at: Date }>("SELECT now() AS at"))[0]!.at.toISOString(), tables: {}, months: {} };
for (const { t } of await all<{ t: string }>("SELECT format('%I.%I', schemaname, tablename) AS t FROM pg_tables WHERE schemaname IN ('public', 'auth') ORDER BY 1")) seen.tables[t] = Number((await all<{ n: string }>(`SELECT count(*) AS n FROM ${t}`))[0]!.n);
// Each shop's month as one fingerprint: every entry with its amount, and whether the month is closed.
for (const m of await all<{ month: string; print: string }>(`SELECT s.company_id || ' ' || s.period AS month, md5((s.closed_at IS NOT NULL)::text || coalesce(string_agg(concat_ws('|', e.idempotency_key, e.line_no, e.date, e.debit, e.credit, e.amount, e.currency), chr(10) ORDER BY e.idempotency_key, e.line_no), '')) AS print
  FROM statements s LEFT JOIN postings p USING (company_id, period) LEFT JOIN entries e ON e.company_id = p.company_id AND e.idempotency_key = p.idempotency_key GROUP BY s.company_id, s.period, s.closed_at ORDER BY 1`)) seen.months[m.month] = m.print;
await db.end();

if (values.take) {
  writeFileSync(values.take, JSON.stringify(seen, null, 1));
  console.log(`${Object.keys(seen.tables).length} tables and ${Object.keys(seen.months).length} months, as they were at ${seen.at}. Restore to exactly this moment.`);
} else {
  const then = JSON.parse(readFileSync(values.compare!, "utf8")) as Seen;
  const differ = (a: Record<string, unknown>, b: Record<string, unknown>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);
  const [tables, months] = [differ(then.tables, seen.tables), differ(then.months, seen.months)];
  for (const t of tables) console.log(`${t}: ${then.tables[t] ?? "no table"} then, ${seen.tables[t] ?? "no table"} restored`);
  for (const m of months.slice(0, 20)) console.log(`${m}: the month isn't the same`);
  console.log(tables.length || months.length ? `NOT THE SAME: ${tables.length} tables, ${months.length} months` : `The same: ${Object.keys(then.tables).length} tables, ${Object.values(then.tables).reduce((a, b) => a + b, 0)} rows, ${Object.keys(then.months).length} months.`);
  if (tables.length || months.length) process.exitCode = 1;
}
