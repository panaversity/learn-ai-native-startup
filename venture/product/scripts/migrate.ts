// Why: brings a database up to date, each file once and whole, and then checks the walls between shops.
//   OWNER_URL=... npm run migrate                 shows what would run, and changes nothing
//   OWNER_URL=... npm run migrate -- --apply      runs it
// OWNER_URL is the tables' owner, on a direct connection. Set it for this one command: the Worker never has it.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { Client } from "pg";

const url = process.env.OWNER_URL;
if (!url) throw new Error("Set OWNER_URL to the tables' owner");
const apply = process.argv.includes("--apply");
const db = new Client({ connectionString: url });
await db.connect();
try {
  const [at] = (await db.query("SELECT current_database() AS name, current_user AS who")).rows;
  console.log(`Database ${at.name}, as ${at.who}`);
  await db.query("SELECT pg_advisory_lock(26)"); // two people running this at once take turns
  const known = (await db.query("SELECT to_regclass('ops.migrations') IS NOT NULL AS yes")).rows[0].yes;
  const done = new Map<string, string>(known ? (await db.query("SELECT file, sha256 FROM ops.migrations")).rows.map((r) => [r.file, r.sha256]) : []);
  if (!known && (await db.query("SELECT to_regclass('public.companies') IS NOT NULL AS yes")).rows[0].yes) throw new Error("This database has our tables but no list of what ran. Start from an empty one");

  const files = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort().map((file) => {
    const sql = readFileSync(`migrations/${file}`, "utf8");
    return { file, sql, sha256: createHash("sha256").update(sql).digest("hex") };
  });
  const changed = files.filter((f) => done.has(f.file) && done.get(f.file) !== f.sha256);
  if (changed.length) throw new Error(`Changed after it ran: ${changed.map((f) => f.file).join(", ")}. Write a new file instead`);
  const todo = files.filter((f) => !done.has(f.file));
  console.log(todo.length ? `To run: ${todo.map((f) => f.file).join(", ")}` : "Up to date");

  if (apply) for (const { file, sql, sha256 } of todo) {
    await db.query("BEGIN");
    try {
      await db.query("CREATE SCHEMA IF NOT EXISTS ops");
      await db.query("CREATE TABLE IF NOT EXISTS ops.migrations (file text PRIMARY KEY, sha256 text NOT NULL, ran_at timestamptz NOT NULL DEFAULT now())");
      await db.query(sql);
      await db.query("INSERT INTO ops.migrations (file, sha256) VALUES ($1, $2)", [file, sha256]);
      await db.query("COMMIT");
      console.log(`Ran ${file}`);
    } catch (error) {
      await db.query("ROLLBACK");
      throw new Error(`${file} failed, and nothing of it stayed`, { cause: error });
    }
  }
  if (!apply && todo.length) console.log("Nothing was changed. Add --apply to run them.");
  else {
    const open = (await db.query("SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = relnamespace WHERE nspname = 'public' AND relkind IN ('r', 'p') AND NOT (relrowsecurity AND relforcerowsecurity)")).rows;
    const strong = (await db.query("SELECT rolname FROM pg_roles WHERE rolname IN ('app_worker', 'app_auth') AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb)")).rows;
    const joined = (await db.query("SELECT r.rolname FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.member WHERE r.rolname IN ('app_worker', 'app_auth')")).rows;
    if (open.length || strong.length || joined.length) throw new Error(`The walls aren't whole. Tables without forced row-level security: ${open.map((r) => r.relname).join(", ") || "none"}. Logins with too much power: ${[...strong, ...joined].map((r) => r.rolname).join(", ") || "none"}`);
    console.log("Walls: every table is forced, and the Worker's logins have no special rights");
  }
} finally {
  await db.end();
}
