// Step 53 gap proof (4.7): checks Neon dev-branch tenant wall as the runtime role.
// Run: node venture/tests/tenant-isolation-check.mjs
// Requires: venture/product/.env with DATABASE_URL (owner) and APP_DATABASE_URL (ledger_worker).
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const base = new URL("../product/", import.meta.url);
const env = Object.fromEntries(
  fs.readFileSync(new URL(".env", base), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }),
);
import { fileURLToPath } from "node:url";
const { neon } = await import(pathToFileURL(fileURLToPath(new URL("node_modules/@neondatabase/serverless/index.mjs", base))).href);
const worker = neon(env.APP_DATABASE_URL);
const owner = neon(env.DATABASE_URL);

const tables = await owner`select format('%I.%I', n.nspname, c.relname) as name,
       c.relrowsecurity and c.relforcerowsecurity as forced,
       pg_has_role('ledger_worker', c.relowner, 'member') as owns
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  join pg_attribute a on a.attrelid=c.oid
  where c.relkind in ('r','p') and a.attname='company_id' and not a.attisdropped
    and n.nspname not in ('pg_catalog','information_schema')
  group by n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity,c.relowner order by 1`;
const role = (await worker`select current_user as u, rolsuper, rolbypassrls from pg_roles where rolname=current_user`)[0];

let ok = true;
const fail = (msg) => { console.log("FAIL:", msg); ok = false; };
if (role.rolsuper || role.rolbypassrls) fail(`runtime role super=${role.rolsuper} bypassrls=${role.rolbypassrls}`);
if (tables.length === 0) fail("no company_id tables found");
for (const t of tables) {
  if (!t.forced) fail(`RLS not forced: ${t.name}`);
  if (t.owns) fail(`worker owns table: ${t.name}`);
  const r = await worker.query(`select count(*)::int as n from ${t.name}`);
  const rows = r.rows ?? r;
  if (Number(rows[0].n) !== 0) fail(`no-company-set returned rows: ${t.name}=${rows[0].n}`);
}
console.log(JSON.stringify({ ok, role: role.u, tableCount: tables.length, forced: tables.every((t)=>t.forced), noneOwned: tables.every((t)=>!t.owns), noCompanySetLeak: ok }));
if (!ok) process.exit(1);
