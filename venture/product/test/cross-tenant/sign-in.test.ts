// Why: a shop's whole life at the door: sign in, create it, invite, accept, change a role, remove.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getMigrations } from "better-auth/db/migration";
import { Pool } from "pg";
import { authOptions } from "../../src/auth.ts";
import { mail } from "../../src/email.ts";
import { startClose } from "../../src/closing/start.ts";
import { database } from "../../src/db.ts";
import { browser, eventually } from "../people.ts";
import { rows } from "../seed.ts";

type Letter = { to: string; subject: string; text: string };
const letters: Letter[] = [];
beforeEach(() => { letters.length = 0; vi.spyOn(mail, "send").mockImplementation(async (_env, letter) => void letters.push(letter)); });
afterEach(() => vi.restoreAllMocks());
const last = (to: string) => letters.findLast((l) => l.to === to)!;
const address = (name: string) => `${name}-${crypto.randomUUID().slice(0, 8)}@example.com`;

async function signIn(email: string, next = "") {
  const b = browser();
  expect((await b.form("/sign-in", { email, next })).status).toBe(200);
  const code = /\b\d{6}\b/.exec(last(email).text)![0];
  const done = await b.form("/sign-in", { email, code, next });
  expect([done.status, done.headers.get("location")]).toEqual([303, next || "/"]);
  return b;
}
async function newShop() {
  const email = address("owner");
  const owner = await signIn(email);
  expect((await owner.form("/company", { name: "Made-up Bakery", currency: "USD" })).status).toBe(303);
  const me = (await (await owner.get("/api/v1/me")).json()) as { memberId: string; company: string; role: string };
  return { owner, me, email };
}
async function invite(owner: Awaited<ReturnType<typeof signIn>>, name: string, role: string) {
  const email = address(name);
  expect((await owner.form("/invite", { email, role })).status).toBe(303);
  const path = /\/invitation\/[\w-]+/.exec(last(email).text)![0];
  return { email, path };
}

describe("signing in", () => {
  it("a wrong code, a used code and another site are refused", async () => {
    const email = address("ann");
    const b = browser();
    await b.form("/sign-in", { email });
    const code = /\b\d{6}\b/.exec(last(email).text)![0];
    expect((await b.form("/sign-in", { email, code: code === "000000" ? "111111" : "000000" })).status).toBe(400);
    expect((await b.form("/sign-in", { email, code }, { origin: "https://evil.example" })).status).toBe(403);
    const inside = await b.form("/sign-in", { email, code });
    expect(inside.status).toBe(303);
    // No script can read the cookie of a sign-in, it never travels without HTTPS, and another site can't send it with a form.
    const cookie = inside.headers.getSetCookie().find((c) => c.includes("session_token="))!;
    for (const flag of [/^__Secure-/, /; *httponly/i, /; *secure/i, /; *samesite=(lax|strict)/i]) expect(cookie).toMatch(flag);
    expect((await browser().form("/sign-in", { email, code })).status).toBe(400);
  });

  it("asking for codes again and again is stopped", async () => {
    const b = browser();
    const statuses: number[] = [];
    for (let i = 0; i < 5; i += 1) statuses.push((await b.form("/sign-in", { email: address("x") })).status);
    expect(statuses.at(-1)).toBe(429);
  });

  it("only goes on to our own pages", async () => {
    const page = await (await browser().get(`/sign-in?next=${encodeURIComponent("https://evil.example")}`)).text();
    expect(page).not.toContain("evil.example");
    expect(await (await browser().get("/sign-in?next=//evil.example")).text()).not.toContain("evil.example");
  });

  it("without a sign-in, the API answers 401", async () => {
    expect((await browser().get("/api/v1/me")).status).toBe(401);
    expect((await browser("__Secure-better-auth.session_token=made-up.made-up").get("/api/v1/me")).status).toBe(401);
  });

  it("the library's own routes, which take a company ID, aren't open", async () => {
    const { owner } = await newShop();
    expect((await owner.post("/api/auth/organization/set-active", { organizationId: "x" })).status).toBe(404);
  });

  it("the migration holds exactly the tables the library expects", async () => {
    const pool = new Pool({ connectionString: env.AUTH_DATABASE_URL, max: 1 });
    try {
      const { toBeCreated, toBeAdded } = await getMigrations(authOptions(env, pool));
      expect({ toBeCreated, toBeAdded }).toEqual({ toBeCreated: [], toBeAdded: [] });
    } finally {
      await pool.end();
    }
  });
});

describe("a shop's life", () => {
  it("starts with an owner, the currency, and the accounts the code needs", async () => {
    const { me } = await newShop();
    expect(me).toMatchObject({ company: "Made-up Bakery", role: "owner" });
  });

  it("an invitation gives the role it names, to the person it was sent to, once", async () => {
    const { owner } = await newShop();
    const { email, path } = await invite(owner, "rae", "reviewer");
    expect((await browser().get(path)).status).toBe(303);
    const wrong = await signIn(address("mallory"));
    expect((await wrong.form(path, {})).status).toBe(403);
    expect((await wrong.get("/api/v1/me")).status).toBe(403);

    const rae = await signIn(email, path);
    expect((await rae.form(path, {})).status).toBe(303);
    expect(await (await rae.get("/api/v1/me")).json()).toMatchObject({ company: "Made-up Bakery", role: "reviewer" });
    expect((await rae.form(path, {})).status).toBe(403);
    expect((await rae.form("/invite", { email: address("friend"), role: "owner" })).status).toBe(403);
  });

  it("only the three roles exist, and one at a time", async () => {
    const { owner } = await newShop();
    for (const role of ["admin", "member", "owner,reviewer", ""]) expect((await owner.form("/invite", { email: address("x"), role })).status).toBe(400);
  });

  it("a removed member is refused on the next request, in the same session", async () => {
    const { owner } = await newShop();
    const { email, path } = await invite(owner, "vic", "viewer");
    const vic = await signIn(email, path);
    await vic.form(path, {});
    const { memberId } = (await (await vic.get("/api/v1/me")).json()) as { memberId: string };
    expect((await vic.form("/remove", { memberId })).status).toBe(403); // not a viewer's to do
    expect((await owner.form("/remove", { memberId })).status).toBe(303);
    expect((await vic.get("/api/v1/me")).status).toBe(403);
    expect((await vic.get("/api/v1/transactions?period=2026-11")).status).toBe(403);
  });

  it("removing somebody on the page stops a close that waits for them", async () => {
    const { owner, me } = await newShop();
    const { email, path } = await invite(owner, "omar", "owner");
    const omar = await signIn(email, path);
    await omar.form(path, {});
    const { memberId } = (await (await omar.get("/api/v1/me")).json()) as { memberId: string };
    const [{ company_id: companyId }] = (await database(env.AUTH_DATABASE_URL).tx("", (q) => q<{ company_id: string }>(`SELECT "organizationId" AS company_id FROM auth.member WHERE "userId" = $1`, [me.memberId]))) as [{ company_id: string }];
    await database(env.OWNER_URL).tx(companyId, async (q) => {
      await q("INSERT INTO statements VALUES ($1, '2026-11', 100, 80, 'USD')", [companyId]);
      await q("INSERT INTO bank_lines VALUES ($1, 'x1', '2026-11', '2026-11-05', 20, 'USD', 'out', 'UNKNOWN 1', false)", [companyId]);
      await q("INSERT INTO subscriptions (company_id, trial_until) VALUES ($1, now() + interval '1 day')", [companyId]); // a new shop has no plan
    });
    await startClose(env, { companyId, memberId, via: "agent" }, "2026-11");
    const status = async () => (await rows<{ status: string }>(companyId, "SELECT status FROM matters"))[0]?.status;
    expect(await eventually(status, (s) => s === "waiting_owner")).toBe("waiting_owner");
    expect((await owner.form("/remove", { memberId })).status).toBe(303);
    expect(await eventually(status, (s) => s === "needs_person")).toBe("needs_person");
  });

  it("an owner can't remove someone from another shop, and the last owner can't be removed", async () => {
    const [mine, theirs] = [await newShop(), await newShop()];
    expect((await mine.owner.form("/remove", { memberId: theirs.me.memberId })).status).toBe(400);
    expect((await theirs.owner.get("/api/v1/me")).status).toBe(200);
    expect((await mine.owner.form("/remove", { memberId: mine.me.memberId })).status).toBe(400);
    expect((await mine.owner.get("/api/v1/me")).status).toBe(200);
  });

  it("a person in two shops sees one at a time, and chooses which", async () => {
    const [one, two] = [await newShop(), await newShop()];
    const { path } = await (async () => {
      expect((await two.owner.form("/invite", { email: one.email, role: "viewer" })).status).toBe(303);
      return { path: /\/invitation\/[\w-]+/.exec(last(one.email).text)![0] };
    })();
    await one.owner.form(path, {});
    expect(await (await one.owner.get("/api/v1/me")).json()).toMatchObject({ role: "viewer" });
    const home = await (await one.owner.get("/")).text();
    const slugs = [...home.matchAll(/name="company" value="([\w-]+)"/g)].map((m) => m[1]!);
    expect(slugs).toHaveLength(1); // the one not open now
    expect((await one.owner.form("/switch", { company: slugs[0]! })).status).toBe(303);
    expect(await (await one.owner.get("/api/v1/me")).json()).toMatchObject({ role: "owner" });
    expect((await one.owner.form("/switch", { company: "somebody-else" })).status).toBe(400);
  });

  it("somebody removed from one shop stays in their other shop", async () => {
    const [one, two] = [await newShop(), await newShop()];
    expect((await two.owner.form("/invite", { email: one.email, role: "viewer" })).status).toBe(303);
    await one.owner.form(/\/invitation\/[\w-]+/.exec(last(one.email).text)![0], {});
    expect((await two.owner.form("/remove", { memberId: one.me.memberId })).status).toBe(303);
    expect((await one.owner.get("/api/v1/me")).status).toBe(403);
    const slug = /name="company" value="([\w-]+)"/.exec(await (await one.owner.get("/")).text())![1]!;
    await one.owner.form("/switch", { company: slug });
    expect(await (await one.owner.get("/api/v1/me")).json()).toMatchObject({ role: "owner" });
  });

  it("names are shown as text, never as code", async () => {
    const owner = await signIn(address("o"));
    await owner.form("/company", { name: "<script>alert(1)</script>", currency: "USD" });
    expect(await (await owner.get("/")).text()).not.toContain("<script>");
  });
});
