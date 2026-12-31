// Why: tries, from outside, to get from one test shop into another on the Worker that is really running.
//   npm run check:walls -- https://staging.your-domain ann+a@your-domain ann+b@your-domain
// Use two addresses of your own, never a customer's. It signs both in, and asks you for the codes they get by email.
// It makes two shops called "TEST SHOP", reads nothing of anyone else's, and changes no real shop.
import { createInterface } from "node:readline/promises";

const [base, one, two] = process.argv.slice(2);
if (!base || !one || !two || one === two) throw new Error("Give the address and two different test emails");
const origin = new URL(base).origin;
const keys = createInterface({ input: process.stdin, output: process.stdout });
const typed = keys[Symbol.asyncIterator]();

function browser() {
  const jar = new Map<string, string>();
  return async (path: string, fields?: Record<string, string>, headers: Record<string, string> = {}) => {
    const r = await fetch(origin + path, { method: fields ? "POST" : "GET", redirect: "manual", headers: { origin, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...headers }, ...(fields && { body: new URLSearchParams(fields) }) });
    for (const line of r.headers.getSetCookie()) {
      const pair = line.split(";")[0]!;
      const at = pair.indexOf("=");
      if (/max-age=0/i.test(line)) jar.delete(pair.slice(0, at));
      else jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return { status: r.status, text: await r.text() };
  };
}
type Browser = ReturnType<typeof browser>;

async function open(email: string, shop: string) {
  const go = browser();
  if ((await go("/sign-in", { email })).status !== 200) throw new Error("No code could be sent");
  process.stdout.write(`Code sent to ${email}: `);
  const code = String((await typed.next()).value ?? "").trim();
  if ((await go("/sign-in", { email, code })).status !== 303) throw new Error("That code didn't work");
  if ((await go("/company", { name: shop, currency: "USD" })).status !== 303) throw new Error("The test shop couldn't be made. Is this address in SHOP_OPENERS?");
  const { memberId } = JSON.parse((await go("/api/v1/me")).text) as { memberId: string };
  // Its short name shows only to its own people, once another shop of theirs is open.
  await go("/company", { name: `${shop} spare`, currency: "USD" });
  const home = (await go("/")).text;
  const slug = new RegExp(`value="([\\w-]+)"><button>Open ${shop}</button>`).exec(home)?.[1];
  if (!slug || (await go("/switch", { company: slug })).status !== 303) throw new Error("The test shop couldn't be opened");
  await go("/feedback", { kind: "praise", job: "", text: `${shop} marker` });
  return { go, memberId, slug };
}

const failed: string[] = [];
const check = (what: string, good: boolean) => { console.log(`${good ? "ok   " : "FAIL "} ${what}`); if (!good) failed.push(what); };
const mark = Date.now().toString(36).toUpperCase();
const a = await open(one, `TEST SHOP A${mark}`);
const b = await open(two, `TEST SHOP B${mark}`);
keys.close();

const nobody: Browser = browser();
check("without a sign-in, the API answers 401", (await nobody("/api/v1/me")).status === 401);
check("without a token, the connector answers 401", (await nobody("/mcp", { x: "1" })).status === 401);
check("a made-up session answers 401", (await nobody("/api/v1/me", undefined, { cookie: "__Secure-better-auth.session_token=x.y" })).status === 401);
check("an unsigned bank feed answers 401", (await nobody("/events/any/bank-feed", { x: "1" })).status === 401);
check("the lab door is shut", (await nobody("/lab/pi/demo-bakery", { x: "1" })).status === 404);
check("the emergency switch refuses a stranger", [401, 403].includes((await nobody("/ops/switch", { x: "1" })).status));
check("A can't open B's shop by its name", (await a.go("/switch", { company: b.slug })).status === 400);
check("A can't remove B's owner", (await a.go("/remove", { memberId: b.memberId })).status === 400 && (await b.go("/api/v1/me")).status === 200);
check("the sign-in library's own routes, which take a shop's ID, are shut", (await a.go("/api/auth/organization/set-active", { organizationId: b.slug })).status === 404);
check("a request that names a shop is refused", (await a.go("/api/v1/transactions?period=2026-11&companyId=x")).status === 400);
check("another site's form is refused", (await a.go("/feedback", { kind: "bug", job: "", text: "x" }, { origin: "https://evil.example" })).status === 403);
for (const path of ["/", "/feedback", "/records", "/api/v1/me", "/api/v1/questions", "/api/v1/transactions?period=2026-11"]) {
  const seen = await a.go(path);
  check(`A sees nothing of B on ${path}`, seen.status === 200 && !seen.text.includes(`B${mark}`) && !seen.text.includes(two));
}
console.log(failed.length ? `\n${failed.length} FAILED. Stop it now: npm run stop -- stop all` : `\nAll held. Shops named "TEST SHOP" with ${mark} are left. They don't count in any report.`);
process.exitCode = failed.length ? 1 : 0;
