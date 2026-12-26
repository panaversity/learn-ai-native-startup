// Why: sets up everything one environment needs, once, on the founder's own computer. Run it in a terminal:
//   npm run setup -- staging            (or production)
// First: `npx wrangler login`, and the Neon branch. It asks for two things, and shows neither while you paste:
// the owner's connection string of that Neon branch, and a Cloudflare token for AI Gateway. All other secrets it makes itself.
// It writes no secret to a file. Run it again after a failure: it only makes what is missing.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { unstable_readConfig as readConfig } from "wrangler";

const which = process.argv[2];
if (which !== "staging" && which !== "production") throw new Error("Say staging or production");
const inEnv = which === "production" ? ["--env", "production"] : [];
const config = readConfig({ config: "wrangler.jsonc", ...(which === "production" && { env: which }) }, { hideWarnings: true });

/** Runs wrangler. A secret goes in through `input`, never as an argument, where other programs could read it. */
function wrangler(args: string[], input?: string) {
  const r = spawnSync("npx", ["wrangler", ...args], { encoding: "utf8", input: input ?? "", shell: process.platform === "win32" });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}
function must(args: string[], input?: string) {
  const r = wrangler(args, input);
  if (!r.ok) throw new Error(`wrangler ${args.join(" ")} failed:\n${r.out}`);
  return r.out;
}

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

console.log(`Setting up ${which}: ${config.name}\n`);
if (/not authenticated/i.test(wrangler(["whoami"]).out)) throw new Error("First sign in: npx wrangler login");

for (const queue of [config.queues.consumers![0]!.dead_letter_queue!, config.queues.producers![0]!.queue]) {
  if (!wrangler(["queues", "info", queue]).ok) must(["queues", "create", queue, "--message-retention-period-secs", "1209600"]); // 14 days: what failed is tried again for twelve
  console.log(`Queue ${queue}: there`);
}
const bucket = config.r2_buckets[0]!.bucket_name!;
if (!wrangler(["r2", "bucket", "info", bucket]).ok) must(["r2", "bucket", "create", bucket]);
console.log(`Bucket ${bucket}: there`);

const listed = wrangler(["secret", "list", "--format", "json", ...inEnv]);
if (!listed.ok && !/not found|does not exist|10007/i.test(listed.out)) throw new Error(`The secrets can't be listed:\n${listed.out}`);
const have = new Set(listed.ok ? [...listed.out.matchAll(/"name":\s*"(\w+)"/g)].map((m) => m[1]!) : []);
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

if (Object.keys(secrets).length) must(["secret", "bulk", ...inEnv], JSON.stringify(secrets));
console.log(`Secrets: ${Object.keys(secrets).length ? `set ${Object.keys(secrets).join(", ")}` : "all there already"}`);
if (secrets.OPS_SECRET) console.log(`\nKeep this in your password manager, as "CloseBook ${which} OPS_SECRET". It works the emergency stop, and isn't shown again:\n${secrets.OPS_SECRET}`);
const missing = readFileSync(".dev.vars.example", "utf8").match(/^WHATSAPP_\w+(?==)/gm)!.filter((n) => !have.has(n));
if (missing.length) console.log(`\nWithout ${missing.join(", ")} WhatsApp stays off. All else works.`);
console.log(`\nNext: npm run check:deploy -- ${which}`);
