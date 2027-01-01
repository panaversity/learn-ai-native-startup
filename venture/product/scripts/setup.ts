// Why: sets up everything one environment needs, once, on the founder's own computer. Run it in a terminal:
//   npm run setup -- staging            (or production)
// First: `npx cf auth login`, and the Neon branch. It asks for two things, and shows neither while you paste:
// the owner's connection string of that Neon branch, and a Cloudflare token for AI Gateway. All other secrets it makes itself.
// Secrets go to Cloudflare in a file that only you can read, never as words of a command, and the file is deleted. Before the
// Worker's first deploy it can't take any, so then they wait in .cloudflare/, and `npm run deploy` hands them over and deletes them.
// Run it again after a failure: it only makes what is missing.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { Client } from "pg";
import { cf, modeOf, must, placeFrom, waitingSecrets, workerOf } from "./cf.ts";

const which = placeFrom(process.argv[2]);
const settings = workerOf(which);
const at = ["--worker", settings.name, "--mode", modeOf(which)];

/** Asks without showing what is typed. */
function ask(question: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error("Run this in a terminal, so that what you paste isn't shown or kept");
  stdout.write(`${question}\n(nothing shows while you paste) > `);
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.resume();
  return new Promise((done) => {
    let text = "";
    const read = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\u0003") process.exit(130);
        if (c === "\r" || c === "\n") {
          stdin.off("data", read);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write("\n");
          return done(text.replace(/\x1b\[20[01]~/g, "").trim()); // some terminals mark a paste
        }
        text = c === "\u007f" ? text.slice(0, -1) : text + c;
      }
    };
    stdin.on("data", read);
  });
}

const login = async <T>(url: string, work: (db: Client) => Promise<T>) => {
  const db = new Client({ connectionString: url, connectionTimeoutMillis: 15_000 });
  await db.connect();
  try { return await work(db); } finally { await db.end(); }
};

console.log(`Setting up ${which}: ${settings.name}\n`);
if (!/"authenticated":\s*true/.test(cf(["auth", "whoami", "--json"]).out)) throw new Error("First sign in: npx cf auth login");

for (const queue of [`${settings.name}-events-failed`, `${settings.name}-events`]) {
  if (!must(["queues", "list", "--name", queue]).answer.includes(`"${queue}"`)) must(["queues", "create", "--queue-name", queue, "--settings-message-retention-period", "1209600"]); // 14 days: what failed is tried again for twelve
  console.log(`Queue ${queue}: there`);
}
const bucket = String(settings.env.RECEIPTS!.name);
if (!cf(["r2", "buckets", "get", bucket]).ok) must(["r2", "buckets", "create", "--name", bucket]);
console.log(`Bucket ${bucket}: there`);

const WAITING = waitingSecrets(which);
const waiting: Record<string, string> = existsSync(WAITING) ? JSON.parse(readFileSync(WAITING, "utf8")) : {};
const listed = cf(["workers", "secrets", "list", ...at]);
if (!listed.ok && !/not found|does not exist|10007/i.test(listed.out)) throw new Error(`The secrets can't be listed:\n${listed.out}`);
const have = new Set([...Object.keys(waiting), ...(listed.ok ? [...listed.answer.matchAll(/"name":\s*"(\w+)"/g)].map((m) => m[1]!) : [])]);
const secrets: Record<string, string> = {};

if (!have.has("DATABASE_URL") || !have.has("AUTH_DATABASE_URL")) {
  const owner = new URL(await ask(`\nThe owner's connection string of Neon's "${which === "staging" ? "dev" : "production"}" branch, with pooling OFF`));
  if (owner.hostname.includes("-pooler")) throw new Error("That is the pooled one. Turn pooling off in Neon, and copy again");
  const migrated = spawnSync(process.execPath, ["scripts/migrate.ts", "--apply"], { stdio: "inherit", env: { ...process.env, OWNER_URL: owner.href } });
  if (migrated.status !== 0) throw new Error("The migrations didn't finish. Nothing was given to the Worker");
  for (const [name, role] of [["DATABASE_URL", "app_worker"], ["AUTH_DATABASE_URL", "app_auth"]] as const) {
    const password = randomBytes(32).toString("base64url");
    await login(owner.href, (db) => db.query(`ALTER ROLE ${role} PASSWORD ${db.escapeLiteral(password)}`));
    const url = new URL(owner.href);
    url.username = role;
    url.password = password;
    url.hostname = url.hostname.replace(/^(ep-[\w-]+?)\./, "$1-pooler."); // the Worker opens many short connections
    const [me] = await login(url.href, async (db) => (await db.query("SELECT current_user AS who, rolsuper OR rolbypassrls AS strong FROM pg_roles WHERE rolname = current_user")).rows);
    if (me.who !== role || me.strong) throw new Error(`${role} isn't the login it should be`);
    secrets[name] = url.href;
  }
  console.log("Logins app_worker and app_auth: new passwords, and both can sign in");
}
if (!have.has("CLOUDFLARE_API_KEY")) {
  const key = await ask("\nA Cloudflare API token that may only run AI Gateway. The Anthropic key stays in the gateway: docs/platform.md");
  if (!key || key.startsWith("sk-ant-")) throw new Error("That is no Cloudflare token. An Anthropic key goes into the gateway, never into the Worker. Nothing was given to the Worker");
  secrets.CLOUDFLARE_API_KEY = key;
}
for (const name of ["LINK_SECRET", "EVENT_SECRET", "CONNECTION_SECRET", "AUTH_SECRET", "OPS_SECRET"]) if (!have.has(name)) secrets[name] = randomBytes(32).toString("hex");

if (Object.keys(secrets).length) {
  mkdirSync(".cloudflare", { recursive: true });
  if (listed.ok) {
    const file = `.cloudflare/handing-over.${process.pid}.json`;
    try {
      writeFileSync(file, JSON.stringify({ secrets: Object.fromEntries(Object.entries(secrets).map(([name, text]) => [name, { name, text, type: "secret_text" }])) }), { mode: 0o600 });
      must(["workers", "secrets", "bulk-edit", ...at, "--file", file]);
    } finally {
      rmSync(file, { force: true });
    }
  } else writeFileSync(WAITING, JSON.stringify({ ...waiting, ...secrets }), { mode: 0o600 });
}
console.log(`Secrets: ${Object.keys(secrets).length ? `set ${Object.keys(secrets).join(", ")}` : "all there already"}`);
if (secrets.OPS_SECRET) console.log(`\nKeep this in your password manager, as "CloseBook ${which} OPS_SECRET". It works the emergency stop, and isn't shown again:\n${secrets.OPS_SECRET}`);
const missing = readFileSync(".dev.vars.example", "utf8").match(/^WHATSAPP_\w+(?==)/gm)!.filter((n) => !have.has(n));
if (missing.length) console.log(`\nWithout ${missing.join(", ")} WhatsApp stays off. All else works.`);
console.log(`\nNext: npm run check:deploy -- ${which}`);
