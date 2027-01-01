// Why: shows the whole product for nothing: no account, no domain, no card. Made-up shops only.
//   npm run demo                a free public link from Cloudflare, new each time, for as long as this runs
//   npm run demo -- --local     only on this computer
//   npm run demo -- --ready     fills a made-up shop first: records in, checked, and its November close started
//   npm run demo -- --fresh --ready --pk     the same with a made-up phone shop in Pakistan, in rupees
//   npm run demo -- --ready --try-signing     leaves the close to you, and lets the accountant allow signing in the chat, which the product doesn't
//   npm run demo -- --ready --meaning     also brings an embedder, about 590 MB the first time, and three papers to search
//   npm run demo -- --local --ready --drill     looks every minute for trouble, as the real one does every ten, for docs/incident-drill.md
//   npm run demo -- --fresh --ready --stripe     pays with a test card at the real Stripe, in its test mode: docs/billing.md
//   npm run demo -- --fresh     forgets the made-up shops of last time first
// Emails aren't sent: this terminal shows them. So nobody else can sign in, also when they have the link.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request as call } from "node:http";
import { parseArgs } from "node:util";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { fillShop, OLIVE, SHOPS } from "./demo-shop.ts";
import { listenAt, makePrices, testStripe } from "./stripe-setup.ts";

const { values } = parseArgs({ options: { stripe: { type: "boolean", default: false }, local: { type: "boolean", default: false }, fresh: { type: "boolean", default: false }, ready: { type: "boolean", default: false }, meaning: { type: "boolean", default: false }, drill: { type: "boolean", default: false }, pk: { type: "boolean", default: false }, "try-signing": { type: "boolean", default: false }, url: { type: "string" } } });
const [DOOR, WORKER, POSTGRES, EMBEDDER] = [8790, 8791, 25490, 8792];
const DIR = ".demo"; // Git ignores it
if (values.fresh) rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

// Passwords and secrets for this computer only. They open nothing else.
const KEPT = `${DIR}/secrets.json`;
const NAMES = ["admin", "owner", "app_worker", "app_auth", "LINK_SECRET", "EVENT_SECRET", "CONNECTION_SECRET", "AUTH_SECRET", "OPS_SECRET"] as const;
if (!existsSync(KEPT)) writeFileSync(KEPT, JSON.stringify(Object.fromEntries(NAMES.map((n) => [n, randomBytes(32).toString("hex")]))), { mode: 0o600 });
const secret = JSON.parse(readFileSync(KEPT, "utf8")) as Record<(typeof NAMES)[number], string>;

const children: ChildProcess[] = [];
const LOG = `${DIR}/log.txt`; // what each part said, for when something goes wrong
writeFileSync(LOG, "", { mode: 0o600 });
const note = (m: unknown) => appendFileSync(LOG, String(m));
const pg = new EmbeddedPostgres({
  databaseDir: `${process.cwd()}/${DIR}/postgres`, user: "admin", password: secret.admin, port: POSTGRES, persistent: true, authMethod: "scram-sha-256",
  createPostgresUser: process.getuid?.() === 0, initdbFlags: ["--encoding=UTF8", "--locale=C"], postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: note, onError: note,
});
let stopping = false;
let hangUp = async (): Promise<unknown> => {}; // Stripe stops telling a link that is gone
async function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const c of children) c.kill();
  await Promise.all([pg.stop().catch(() => {}), hangUp().catch(note)]);
  process.exit(code);
}
process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));

/** Runs one of our own programs, and gives back what it says. */
type Program = { file: string; env?: Record<string, string> };
const CF: Program = { file: "node_modules/cf/bin/cf" };
const VITE: Program = { file: "node_modules/vite/bin/vite.js" };
function run(program: Program, args: string[], hear: (all: string) => void) {
  const child = spawn(process.execPath, [program.file, ...args], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...program.env, CI: "1", NO_COLOR: "1" } });
  children.push(child);
  let all = "";
  for (const out of [child.stdout, child.stderr]) out.on("data", (d: Buffer) => { all += d; note(d); hear(all); });
  child.on("exit", () => { if (!stopping) { console.error(`\nThis part stopped: ${args[0]}\n${all.slice(-1500)}`); void stop(1); } });
}
const hearing = (program: Program, args: string[], what: RegExp, seconds: number, also: (all: string) => void = () => {}) =>
  new Promise<string>((found, failed) => {
    let said = ""; // shown if it never gets ready, without this computer's passwords
    const hide = (text: string) => Object.values(secret).reduce((t, s) => t.replaceAll(s, "***"), text);
    const timer = setTimeout(() => failed(new Error(`No answer after ${seconds} seconds from: ${args[0]}\nIts last words:\n${hide(said).slice(-1500) || "(none)"}`)), seconds * 1000);
    run(program, args, (all) => { said = all; also(all); const m = what.exec(all); if (m) { clearTimeout(timer); found(m[0]); } });
  });

async function database() {
  if (!existsSync(`${DIR}/postgres/PG_VERSION`)) await pg.initialise();
  await pg.start();
  const db = pg.getPgClient("postgres", "127.0.0.1");
  await db.connect();
  try {
    if (!(await db.query("SELECT 1 FROM pg_roles WHERE rolname = 'owner'")).rowCount) await db.query(`CREATE ROLE owner LOGIN CREATEROLE BYPASSRLS PASSWORD '${secret.owner}'`);
    if (!(await db.query("SELECT 1 FROM pg_database WHERE datname = 'closebook'")).rowCount) await db.query("CREATE DATABASE closebook OWNER owner");
    const done = spawnSync(process.execPath, ["scripts/migrate.ts", "--apply"], { encoding: "utf8", env: { ...process.env, OWNER_URL: at("owner") } });
    if (done.status !== 0) throw new Error(`The database couldn't be made ready:\n${done.stdout}${done.stderr}`);
    if (values.meaning) await standIn();
  await freeTime();
    for (const role of ["app_worker", "app_auth"] as const) await db.query(`ALTER ROLE ${role} PASSWORD '${secret[role]}'`);
  } finally {
    await db.end();
  }
}
const at = (role: "owner" | "app_worker" | "app_auth") => `postgresql://${role}:${secret[role]}@127.0.0.1:${POSTGRES}/closebook`;

/**
 * Stands between the link and the Worker. Cloudflare's local tools under /cdn-cgi/ can read every shop, so they
 * never go out. And Cloudflare's free link holds back a streamed answer, so one that holds a single message
 * goes out as plain JSON, which MCP allows.
 */
function door({ host, protocol }: URL) {
  return createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    let plain = "/cdn-cgi"; // what can't be read is refused
    try { plain = decodeURIComponent(path).replaceAll("\\", "/"); } catch {}
    if (/^\/+(cdn-cgi|lab|ops)(\/|$)/i.test(plain)) return void res.writeHead(404).end("Not found");
    const on = call({ host: "127.0.0.1", port: WORKER, method: req.method, path: req.url, headers: { ...req.headers, host, "x-forwarded-host": host, "x-forwarded-proto": protocol.slice(0, -1) } }, (answer) => {
      const headers = { ...answer.headers };
      if (!/^text\/event-stream/.test(headers["content-type"] ?? "")) return void answer.pipe(res.writeHead(answer.statusCode!, headers));
      const parts: Buffer[] = [];
      answer.on("data", (d: Buffer) => parts.push(d));
      answer.on("end", () => {
        const text = Buffer.concat(parts).toString("utf8");
        const messages = text.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n")).filter(Boolean);
        delete headers["transfer-encoding"];
        delete headers["content-length"];
        const one = messages.length === 1;
        res.writeHead(answer.statusCode!, one ? { ...headers, "content-type": "application/json" } : headers).end(one ? messages[0] : text);
      });
    });
    on.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end("Not ready yet"); });
    req.on("aborted", () => on.destroy());
    req.pipe(on);
  });
}

/** This computer's Postgres has no pgvector. The few papers of a demo can do with a slow stand-in that gives the same closeness. */
async function standIn() {
  const db = new Client({ connectionString: at("owner") });
  await db.connect();
  try {
    if ((await db.query("SELECT 1 FROM pg_type WHERE typname = 'vector'")).rowCount) return;
    await db.query(`BEGIN;
      CREATE DOMAIN vector AS text;
      CREATE FUNCTION apart(a text, b text) RETURNS float8 LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
        SELECT 1 - sum(x * y) / sqrt(sum(x * x) * sum(y * y)) FROM unnest(translate(a, '[]', '{}')::float8[], translate(b, '[]', '{}')::float8[]) AS v(x, y) $$;
      CREATE OPERATOR <=> (LEFTARG = text, RIGHTARG = text, FUNCTION = apart);
      ALTER TABLE passages ADD COLUMN embedding vector;
      ALTER TABLE knowledge_passages ADD COLUMN embedding vector;
      ALTER TABLE memory ADD COLUMN embedding vector;
      COMMIT`);
  } finally {
    await db.end();
  }
}

/** A new shop has no plan, so it starts nothing. In the demo each one gets free time, as a person could give it by hand. */
async function freeTime() {
  const db = new Client({ connectionString: at("owner") });
  await db.connect();
  try {
    await db.query(`CREATE OR REPLACE FUNCTION demo_time() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
      BEGIN
        INSERT INTO subscriptions (company_id, trial_until) VALUES (NEW.company_id, now() + interval '1 year') ON CONFLICT DO NOTHING;
        RETURN NULL;
      END $$;
      CREATE OR REPLACE TRIGGER demo_time AFTER INSERT ON companies FOR EACH ROW EXECUTE FUNCTION demo_time()`);
  } finally {
    await db.end();
  }
}

/** The same embedder as in the product, in a smaller copy, on this computer. */
async function embedder() {
  if (!existsSync("privacy-filter/node_modules/@huggingface/transformers")) {
    console.log("Getting the parts of the embedder. A few minutes, once.");
    const got = spawnSync("npm ci --no-audit --no-fund", { cwd: "privacy-filter", shell: true, encoding: "utf8" }); // a shell, because npm is a .cmd file on Windows
    if (got.status !== 0) throw new Error(`The embedder's parts couldn't be installed:\n${got.stderr?.slice(-1500)}`);
  }
  if (!existsSync(".models/Xenova/bge-m3/onnx/model_quantized.onnx")) console.log("Downloading the embedder, about 590 MB, once. How long depends on your internet.");
  const child = spawn(process.execPath, ["scripts/local-embedder.ts"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PORT: String(EMBEDDER) } });
  children.push(child);
  await new Promise<void>((ready, failed) => {
    let said = "";
    for (const out of [child.stdout, child.stderr]) out.on("data", (d: Buffer) => { said += d; note(d); if (said.includes("The embedder is ready")) ready(); });
    child.on("exit", () => failed(new Error(`The embedder stopped:\n${said.slice(-1500)}`)));
  });
}

async function tunnelName(page: string): Promise<string | null> {
  for (let tries = 0; tries < 200 && !stopping; tries += 1) {
    const said = await fetch(`http://${page}/quicktunnel`).then((r) => r.json(), () => null) as { hostname?: string } | null;
    if (/^[\w-]+\.trycloudflare\.com$/.test(said?.hostname ?? "")) return said!.hostname!;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return null;
}

/** Cloudflare can publish a new link's address minutes late. We ask a public address book, and not this computer, which would remember a no. */
async function outside(host: string) {
  console.log("\nThe link itself may need some minutes. Wait for the next line before you open it.");
  for (let tries = 0; tries < 120 && !stopping; tries += 1) {
    const said = await fetch(`https://dns.google/resolve?name=${host}`).then((r) => r.json(), () => null) as { Status?: number } | null;
    if (said?.Status === 0) return console.log("\nThe link works from outside now.");
    await new Promise((r) => setTimeout(r, 15_000));
  }
}

const shown = new Set<string>();
const post: { to: string; text: string }[] = []; // what --ready still has to read
async function nextLetter(to: string, about: RegExp): Promise<string> {
  for (let tries = 0; tries < 240; tries += 1) {
    const at = post.findIndex((l) => l.to === to && about.test(l.text));
    if (at >= 0) return post.splice(at, 1)[0]!.text;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email came for ${to}`);
}
let filling = values.ready;
/** The local runtime keeps each email in a file, and names it. */
function letters(all: string) {
  for (const [, to, subject, file] of all.matchAll(/To: ([^\r\n]+)\r?\nSubject: ([^\r\n]+)[\s\S]*?Text: ([^\r\n]+\.txt)\r?\n/g)) {
    if (shown.has(file!)) continue;
    shown.add(file!);
    const text = readFileSync(file!, "utf8").trim();
    if (filling) post.push({ to: to!, text });
    else console.log(`\n--- Email to ${to}: ${subject}\n${text}\n---`);
  }
}

try {
  console.log("Starting. The first time takes a few minutes.");
  await database();
  if (values.meaning) await embedder();
  let link = values.url ?? `http://localhost:${DOOR}`;
  if (!values.local && !values.url) {
    // The link is printed, and the tunnel program also tells it on a small page of its own. On one computer the first never came.
    let asked = false;
    link = await new Promise<string>((found, failed) => {
      hearing(CF, ["tunnels", "quick-start", `http://127.0.0.1:${DOOR}`], /https:\/\/[\w-]+\.trycloudflare\.com/, 240, (all) => {
        const page = /metrics server on (127\.0\.0\.1:\d+)/.exec(all)?.[1];
        if (page && !asked) { asked = true; void tunnelName(page).then((name) => { if (name) found(`https://${name}`); }); }
      }).then(found, failed);
    });
  }
  await new Promise<void>((ready, failed) => door(new URL(link)).on("error", failed).listen(DOOR, "127.0.0.1", ready));

  const mine = existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8") : "";
  const key = /^ANTHROPIC_API_KEY=.+$/m.exec(mine)?.[0];
  const paying: string[] = [];
  if (values.stripe) {
    if (!link.startsWith("https://")) throw new Error("Stripe has to reach the demo, so leave --local out");
    const theirs = /^STRIPE_KEY=(.+)$/m.exec(mine)?.[1]?.trim().replace(/^["']|["']$/g, "");
    const stripe = testStripe(theirs);
    console.log("Making our prices in your Stripe test account.");
    const prices = await makePrices(stripe);
    const hook = await listenAt(stripe, link);
    hangUp = hook.remove;
    paying.push(`STRIPE_KEY=${theirs}`, `STRIPE_PRICES=${prices.join(",")}`, `STRIPE_WEBHOOK_SECRET=${hook.secret}`);
  }
  const vars = [`DATABASE_URL=${at("app_worker")}`, `AUTH_DATABASE_URL=${at("app_auth")}`, `BASE_URL=${link}`, "ALERT_EMAIL=founder@example.com", "SHOP_OPENERS=*", ...paying, ...(values["try-signing"] ? ["SIGN_IN_CHAT=on"] : []), ...(values.meaning ? [`LOCAL_EMBEDDER_URL=http://127.0.0.1:${EMBEDDER}`] : []), ...(["LINK_SECRET", "EVENT_SECRET", "CONNECTION_SECRET", "AUTH_SECRET", "OPS_SECRET"] as const).map((n) => `${n}=${secret[n]}`), ...(key ? [key] : [])];
  writeFileSync(`${DIR}/.dev.vars`, vars.join("\n"), { mode: 0o600 });
  // The same build as a deploy makes, with the extras of our own computer. Vite's own server would also hand out our source, and this one may have a public link.
  const env = { DEMO_DIR: DIR, DEMO_HOST: new URL(link).hostname };
  const built = spawnSync(process.execPath, [CF.file, "build", "--mode", "development"], { encoding: "utf8", env: { ...process.env, ...env, NO_COLOR: "1" } });
  note(`${built.stdout}${built.stderr}`);
  if (built.status !== 0) throw new Error(`The Worker couldn't be built:\n${built.stderr.slice(-1500)}`);
  await hearing({ ...VITE, env }, ["preview", "--port", String(WORKER), "--host", "127.0.0.1", "--strictPort"], /Local:\s+http/, 300, letters); // a slow computer needs minutes the first time

  if (values.ready) {
    const shop = values.pk ? SHOPS.mobile : SHOPS.olive;
    console.log("Filling the made-up shop. This takes a minute or two.");
    await fillShop(`http://127.0.0.1:${DOOR}`, nextLetter, !values["try-signing"], values.meaning, shop);
    filling = false;
    console.log(`${shop.name} is ready${values["try-signing"] ? "" : ", and the close of November 2026 has started"}. Sign in as ${OLIVE}.`);
  }
  // Nothing keeps the clock on this computer, so we do. Without it /health says that the schedule stopped, and no alarm can ring.
  const look = () => fetch(`http://127.0.0.1:${WORKER}/cdn-cgi/local/scheduled?cron=${encodeURIComponent("*/10 * * * *")}`).then((r) => note(`look: ${r.status}\n`), note);
  await look();
  setInterval(look, (values.drill || values.stripe ? 1 : 10) * 60_000);
  if (values.drill) writeFileSync(`${DIR}/drill.ps1`, `$env:BASE_URL = "http://127.0.0.1:${WORKER}"\n$env:OPS_SECRET = "${secret.OPS_SECRET}"\n`, { mode: 0o600 });
  if (values.stripe) writeFileSync(`${DIR}/owner.ps1`, `$env:OWNER_URL = "${at("owner")}"\n`, { mode: 0o600 });
  console.log(`\nCloseBook is running.\n\n  Open:                       ${link}\n  Connector for an AI app:    ${link}/mcp\n
Every email shows here instead of being sent. Use any made-up address, such as olive@example.com.
Use made-up data only. ${key ? "" : "There is no Anthropic key, so messages and receipts aren't read. All else works.\n"}The walk-through: docs/demo.md. To stop: Ctrl+C.`);
  if (!values.local && !values.url) void outside(new URL(link).host);
} catch (error) {
  console.error(error instanceof Error ? error.message : "The database didn't start");
  console.error(`More is in ${LOG}`);
  await stop(1);
}
