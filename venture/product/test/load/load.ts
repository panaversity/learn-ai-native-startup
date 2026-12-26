// Why: finds out what breaks first when there are ten times as many shops, and all of them close on the same morning.
//   npm run load -- --shops 50      the pilot is five shops. Made-up shops only; it makes them, and never touches others
//   TARGET_URL   where the product runs. On this computer: the Worker that `npm run demo` starts, http://127.0.0.1:8791
//   OWNER_URL    the login of the tables' owner, to make the shops and to look
//   LINK_SECRET, AUTH_SECRET   the same as the Worker's, so that it can come in as each made-up person
// It uses no model, so it costs nothing there. On staging Cloudflare and Neon count the requests: a few cents at most.
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { signLink } from "../../src/links.ts";

const { values } = parseArgs({ options: { shops: { type: "string", default: "50" }, lines: { type: "string", default: "200" }, "at-once": { type: "string", default: "100" } } });
const [SHOPS, LINES, MONTH] = [Number(values.shops), Number(values.lines), "2026-11"];
const { TARGET_URL, OWNER_URL, LINK_SECRET, AUTH_SECRET } = process.env;
if (!TARGET_URL || !OWNER_URL || !LINK_SECRET || !AUTH_SECRET) throw new Error("Set TARGET_URL, OWNER_URL, LINK_SECRET and AUTH_SECRET");
// It makes shops and signs for people who don't exist, so it never goes near a real shop.
if (!/^(localhost|127\.0\.0\.1|staging\..+)$/.test(new URL(TARGET_URL!).hostname)) throw new Error("Only on this computer or on staging");

const db = new Client({ connectionString: OWNER_URL });
await db.connect();
const all = async <T>(sql: string, values: unknown[] = []) => (await db.query(sql, values)).rows as T[];
const run = `load-${randomBytes(3).toString("hex")}`;
type Shop = { id: string; key: string; cookie: string; word: string };

async function make(n: number): Promise<Shop> {
  const [id, key, session, word] = [`${run}-${n}`, `cbk_${randomBytes(32).toString("base64url")}`, randomUUID(), `CANARY${n}X`];
  const [olive, rae] = [`olive-${id}`, `rae-${id}`];
  await db.query("BEGIN");
  await all(`INSERT INTO auth."organization" (id, name, slug, currency, "createdAt") VALUES ($1, $2, $1, 'USD', now())`, [id, `Load ${n}`]);
  for (const [who, role] of [[olive, "owner"], [rae, "reviewer"]] as const) {
    await all(`INSERT INTO auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $1, $1 || '@example.com', true, now(), now())`, [who]);
    await all(`INSERT INTO auth."member" (id, "organizationId", "userId", role, "createdAt") VALUES ($1, $2, $1, $3, now())`, [who, id, role]);
  }
  await all(`INSERT INTO auth.session (id, token, "userId", "expiresAt", "createdAt", "updatedAt", "activeOrganizationId") VALUES ($1, $1, $2, now() + interval '1 day', now(), now(), $3)`, [session, rae, id]);
  await all("INSERT INTO api_keys (company_id, key_id, key_hash, name, scopes, made_by) VALUES ($1, $1, $2, 'load', '{books:read,close:start}', $3)", [id, createHash("sha256").update(key).digest("hex"), olive]);
  for (const [code, kind] of [["sales", "income"], ["supplies", "expense"]]) await all("INSERT INTO accounts (company_id, code, name, kind) VALUES ($1, $2, $2, $3) ON CONFLICT DO NOTHING", [id, code, kind]);
  // Half sales with an invoice, half costs with a bill, except four lines that only the owner can explain.
  await all(`INSERT INTO open_documents (company_id, document_id, number, kind, open_amount, currency, expected_date, account)
    SELECT $1, 'd' || i, $3 || '-' || i, CASE WHEN i % 2 = 0 THEN 'invoice' ELSE 'bill' END, 10 + i, 'USD', '2026-11-10', CASE WHEN i % 2 = 0 THEN 'sales' ELSE 'supplies' END FROM generate_series(1, $2::int - 4) i`, [id, LINES, word]);
  await all(`INSERT INTO bank_lines (company_id, bank_id, period, date, amount, currency, direction, reference)
    SELECT $1, 'b' || i, '${MONTH}', '2026-11-10', 10 + i, 'USD', CASE WHEN i % 2 = 0 THEN 'in' ELSE 'out' END, $3 || CASE WHEN i > $2::int - 4 THEN ' CARD ' ELSE '-' END || i FROM generate_series(1, $2::int) i`, [id, LINES, word]);
  await all(`INSERT INTO statements (company_id, period, opening, closing, currency) SELECT $1, '${MONTH}', 1000, 1000 + sum(CASE direction WHEN 'in' THEN amount ELSE -amount END), 'USD' FROM bank_lines WHERE company_id = $1`, [id]);
  await db.query("COMMIT");
  return { id, key, word, cookie: `better-auth.session_token=${encodeURIComponent(`${session}.${createHmac("sha256", AUTH_SECRET!).update(session).digest("base64")}`)}` };
}

const failed: Record<string, number> = {};
const seen: { shop: Shop; text: string }[] = [];
async function call(what: string, times: number[], shop: Shop, path: string, init: RequestInit): Promise<string> {
  const from = performance.now();
  try {
    const r = await fetch(TARGET_URL + path, { redirect: "manual", signal: AbortSignal.timeout(60_000), ...init, headers: { origin: TARGET_URL!, ...init.headers } });
    const text = await r.text();
    seen.push({ shop, text });
    if (r.status >= 400) failed[`${what}: ${r.status}`] = (failed[`${what}: ${r.status}`] ?? 0) + 1;
    return text;
  } catch (error) {
    failed[`${what}: ${(error as Error).name}`] = (failed[`${what}: ${(error as Error).name}`] ?? 0) + 1;
    return "";
  } finally {
    times.push(performance.now() - from);
  }
}
const tool = (times: number[], shop: Shop, name: string, input: object) => call(name, times, shop, `/api/v1/tools/${name}`, { method: "POST", headers: { authorization: `Bearer ${shop.key}`, "content-type": "application/json" }, body: JSON.stringify(input) });
const ms = (times: number[]) => { const s = times.toSorted((a, b) => a - b); const at = (p: number) => Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0); return `${s.length} calls, half under ${at(0.5)} ms, 95% under ${at(0.95)} ms, slowest ${at(1)} ms`; };

let most = 0;
let watching = true;
const watch = (async () => {
  const eye = new Client({ connectionString: OWNER_URL });
  await eye.connect();
  while (watching) {
    most = Math.max(most, Number((await eye.query("SELECT count(*) AS n FROM pg_stat_activity WHERE usename IN ('app_worker', 'app_auth')")).rows[0].n));
    await new Promise((r) => setTimeout(r, 50));
  }
  await eye.end();
})();
const until = async (status: string[], seconds: number) => {
  const from = Date.now();
  for (;;) {
    const [{ n }] = (await all<{ n: string }>("SELECT count(*) AS n FROM matters WHERE company_id LIKE $1 AND status = ANY($2)", [`${run}-%`, status])) as [{ n: string }];
    if (Number(n) === SHOPS || Date.now() - from > seconds * 1000) return `${n} of ${SHOPS} in ${((Date.now() - from) / 1000).toFixed(1)} s`;
    await new Promise((r) => setTimeout(r, 200));
  }
};
/** People don't all press in the same millisecond, so at most this many calls are open. */
async function together<T>(items: T[], work: (item: T) => Promise<unknown>): Promise<void> {
  const left = [...items];
  await Promise.all(Array.from({ length: Number(values["at-once"]) }, async () => { for (let i = left.shift(); i; i = left.shift()) await work(i); }));
}
const phase = async (name: string, work: () => Promise<string>) => { most = 0; const said = await work(); console.log(`| ${name} | ${said} | ${most} |`); };

console.log(`Making ${SHOPS} shops with ${LINES} bank lines each`);
const shops: Shop[] = [];
for (let n = 1; n <= SHOPS; n += 1) shops.push(await make(n));
console.log(`\n| Part | Result | Most database connections |\n| --- | --- | --- |`);
const [starts, reads, decisions]: [number[], number[], number[]] = [[], [], []];
await phase("Every close starts at once", async () => { await Promise.all(shops.map((s) => tool(starts, s, "start_close", { period: MONTH }))); return ms(starts); });
await phase("They reach the owner's questions", () => until(["waiting_owner"], 60));
await phase("Every shop asks ten things at once", async () => {
  const ask = [["get_close_status", { period: MONTH }], ["ask_books", { ask: "spend", period: MONTH }], ["list_transactions", { period: MONTH }], ["list_exceptions", { period: MONTH }], ["list_open_questions", {}]] as const;
  await together([...ask, ...ask].flatMap((a) => shops.map((s) => [s, ...a] as const)), ([s, name, input]) => tool(reads, s, name, input));
  return ms(reads);
});
// The owners' answers. They go in as from our own screen, so here they are written, and one event wakes each close: that is what the screen does.
await phase("They reach the accountant", async () => {
  const session = async (s: Shop) => { const t = randomUUID(); await all(`INSERT INTO auth.session (id, token, "userId", "expiresAt", "createdAt", "updatedAt", "activeOrganizationId") VALUES ($1, $1, $2, now() + interval '1 day', now(), now(), $3)`, [t, `olive-${s.id}`, s.id]); return `better-auth.session_token=${encodeURIComponent(`${t}.${createHmac("sha256", AUTH_SECRET!).update(t).digest("base64")}`)}`; };
  const questions = await all<{ company_id: string; question_id: string }>("SELECT company_id, question_id FROM questions WHERE company_id LIKE $1 AND status = 'waiting'", [`${run}-%`]);
  const cookies = new Map<string, string>();
  for (const s of shops) cookies.set(s.id, await session(s));
  await together(questions, (q) => call("answer", decisions, shops.find((s) => s.id === q.company_id)!, `/api/v1/questions/${encodeURIComponent(q.question_id)}/answer`, { method: "POST", headers: { cookie: cookies.get(q.company_id)!, "content-type": "application/json" }, body: JSON.stringify({ text: "Shelves for the shop" }) }));
  return `${questions.length} answers, then ${await until(["waiting_review"], 60)}`;
});
await phase("Every accountant signs at once", async () => {
  const waiting = await all<{ company_id: string; proposal_id: string; payload_hash: string; expires_at: Date }>("SELECT * FROM proposals WHERE company_id LIKE $1 AND status = 'PENDING'", [`${run}-%`]);
  const signs: number[] = [];
  await together(waiting, async (p) => {
    const token = await signLink(LINK_SECRET!, { companyId: p.company_id, proposalId: p.proposal_id, memberId: `rae-${p.company_id}`, expiresAt: p.expires_at.getTime() });
    const shop = shops.find((s) => s.id === p.company_id)!;
    await call("look", signs, shop, `/approve/${token}`, { headers: { cookie: shop.cookie } });
    await call("sign", signs, shop, `/approve/${token}`, { method: "POST", headers: { cookie: shop.cookie }, body: new URLSearchParams({ decision: "approve", payloadHash: p.payload_hash }) });
  });
  return `${ms(signs)}, then ${await until(["closed"], 60)}`;
});
watching = false;
await watch;
const stuck = await all<{ status: string; n: string }>("SELECT status, count(*) AS n FROM matters WHERE company_id LIKE $1 AND status <> 'closed' GROUP BY 1", [`${run}-%`]);
if (stuck.length) console.log(`\nNot closed: ${stuck.map((s) => `${s.n} ${s.status}`).join(", ")}`);

const [books] = (await all<{ shops: string; bad: string }>(`SELECT count(*) AS shops, count(*) FILTER (WHERE n <> $2) AS bad FROM (SELECT company_id, count(*) AS n FROM entries WHERE company_id LIKE $1 GROUP BY 1) e`, [`${run}-%`, LINES - 4])) as [{ shops: string; bad: string }];
// Four lines have no rule, so they stay open and are never booked.
const twice = await all("SELECT company_id FROM postings WHERE company_id LIKE $1 GROUP BY 1 HAVING count(*) > 1", [`${run}-%`]);
const strangers = seen.filter(({ shop, text }) => [...text.matchAll(/CANARY\d+X/g)].some(([w]) => w !== shop.word)).length;
console.log(`\nFailed calls: ${Object.keys(failed).length ? JSON.stringify(failed) : "none"}`);
console.log(`Booked: ${books.shops} shops, ${books.bad} with the wrong number of entries, ${twice.length} booked twice`);
console.log(`Another shop's word in an answer: ${strangers} of ${seen.length}. Answers with their own: ${seen.filter(({ shop, text }) => text.includes(shop.word)).length}`);
await db.end();
if (stuck.length || strangers || twice.length || Object.keys(failed).length) process.exitCode = 1;
