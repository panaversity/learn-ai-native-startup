// Why: gives app_worker a new password and the Worker its connection string,
// checks each before going on, and never prints either.
// Usage: node scripts/connect-worker.mjs <neon-host>/<database>?sslmode=require <worker-url>

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import pg from "pg";

const [target, worker] = process.argv.slice(2);
if (!target || !worker) {
  console.error("Usage: node scripts/connect-worker.mjs <host>/<database>?sslmode=require <worker-url>");
  process.exit(1);
}
const password = randomBytes(24).toString("hex");
const url = `postgresql://app_worker:${password}@${target}`;
const ask = createInterface({ input: process.stdin, output: process.stdout });

const sql = `ALTER ROLE app_worker PASSWORD '${password}';`;
const clipboard = { win32: "clip", darwin: "pbcopy" }[process.platform] ?? process.env.CLIPBOARD;
if (!clipboard || spawnSync(clipboard, { input: sql, shell: true }).status !== 0) {
  console.error("Could not reach the clipboard. Nothing was changed.");
  process.exit(1);
}

console.log("1. The SQL is in your clipboard. In Neon's SQL Editor: clear it, paste, Run.");
for (;;) {
  await ask.question("   Then press Enter here. ");
  const problem = await signIn();
  if (!problem) break;
  console.log(`   Not yet: ${problem}. Copy nothing else; paste and run it again.`);
}
console.log("2. app_worker can sign in, and can't skip row-level security.");
ask.close();

const put = spawnSync("npx wrangler secret put DATABASE_URL", { input: url, shell: true, encoding: "utf8" });
if (put.status !== 0) {
  console.error("Wrangler failed:", `${put.stdout}${put.stderr}`.replaceAll(password, "***"));
  process.exit(1);
}
console.log("3. The Worker has its connection string. Waiting 15 seconds for it to take effect.");
await new Promise((done) => setTimeout(done, Number(process.env.WAIT_MS ?? 15_000)));

const bakery = { "x-test-company": "sample-bakery" };
await call("The bakery asks for its rows", "/rows", bakery);
await call("The bakery asks for the toy shop's rows", "/rows?company=sample-toyshop", bakery);
await call("No company is set", "/rows", {});

async function signIn() {
  const db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 15_000 });
  try {
    await db.connect();
    const { rows } = await db.query(
      "SELECT rolsuper OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname = current_user",
    );
    return rows[0]?.unsafe === false ? "" : "this role can skip row-level security";
  } catch (error) {
    return error.code === "28P01" ? "the password isn't set" : `${error.code ?? "error"} ${error.message}`;
  } finally {
    await db.end().catch(() => undefined);
  }
}

async function call(label, path, headers) {
  const answer = await fetch(new URL(path, worker), { headers });
  console.log(`\n${label}: GET ${path}\n${await answer.text()}`);
}
