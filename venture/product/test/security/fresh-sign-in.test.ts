// Why: the founder's decision of 2026-12-31. A laptop left open, or a stolen sign-in, may not sign a month: whoever signs
// typed a code within the last hour. In one sitting an accountant signs for many shops without another one.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { database } from "../../src/db.ts";
import { openDoor } from "../../src/doors.ts";
import { mail } from "../../src/email.ts";
import { signLink } from "../../src/links.ts";
import { as } from "../people.ts";
import { demoShop, goodClose, rows, seed } from "../seed.ts";

const letters: string[] = [];
beforeEach(() => { letters.length = 0; vi.spyOn(mail, "send").mockImplementation(async (_env, l) => void letters.push(l.text)); });
afterEach(() => vi.restoreAllMocks());

/** One accountant for every shop here. */
const RAE = `rae-${crypto.randomUUID().slice(0, 8)}`;
const change = (companyId: string, sql: string, params: unknown[] = []) => database(env.OWNER_URL).tx(companyId, (q) => q(sql, params));
const age = (minutes: number) => change("", `UPDATE auth.session SET "createdAt" = now() - make_interval(mins => $1) WHERE "userId" = $2`, [minutes, RAE]);
async function toSign() {
  const { companyId } = await seed(demoShop());
  await change(companyId, "UPDATE members SET member_id = $1 WHERE member_id = 'rae'", [RAE]);
  const out = await openDoor(env).propose({ companyId, memberId: "olive", via: "agent" }, "close_month", goodClose, "k", { conversationId: "app:none" });
  const [p] = await rows<{ proposal_id: string; payload_hash: string; expires_at: Date }>(companyId, "SELECT * FROM proposals");
  expect(out.status).toBe("PENDING");
  const path = `/approve/${await signLink(env.LINK_SECRET, { companyId, proposalId: p!.proposal_id, memberId: RAE, expiresAt: p!.expires_at.getTime() })}`;
  const status = async () => (await rows<{ status: string }>(companyId, "SELECT status FROM proposals"))[0]!.status;
  return { companyId, path, status, yes: { decision: "approve", payloadHash: p!.payload_hash }, no: { decision: "reject", note: "The rent is missing", payloadHash: p!.payload_hash } };
}

it("an old sign-in reads the month and can send it back, but can't sign it", async () => {
  const [m, other] = [await toSign(), await toSign()];
  const [rae, there] = [await as(m.companyId, RAE), await as(other.companyId, RAE)];
  await age(61);
  const seen = await rae.get(m.path);
  expect(seen.status).toBe(200);
  expect(await seen.text()).toContain(`/sign-in?next=${encodeURIComponent(m.path)}`); // said before she reads it all, and not after
  const refused = await rae.form(m.path, m.yes);
  expect([refused.status, await m.status()]).toEqual([403, "PENDING"]);
  expect(await refused.text()).toContain("/sign-in?next=");
  expect(await rows(m.companyId, `SELECT 1 FROM audit WHERE member_id = '${RAE}' AND reason LIKE 'SIGN_IN_TOO_OLD%'`)).toHaveLength(1);
  expect((await there.form(other.path, other.no)).status).toBe(200);
  expect(await other.status()).toBe("REJECTED");
});

it("one code is enough for every shop she signs within the hour", async () => {
  const months = [await toSign(), await toSign()];
  for (const m of months) {
    const rae = await as(m.companyId, RAE);
    await age(59);
    expect(await (await rae.get(m.path)).text()).not.toContain("/sign-in?next=");
    expect((await rae.form(m.path, m.yes)).status).toBe(200);
    expect(await m.status()).not.toBe("PENDING");
  }
});

it("after the code she is back at the month she was signing, though she works for other shops too", async () => {
  const [one, two] = [await toSign(), await toSign()];
  const rae = await as(one.companyId, RAE);
  const org = (id: string) => change("", `INSERT INTO auth."organization" (id, name, slug, currency, "createdAt") VALUES ($1, 'Made-up shop', $1, 'USD', now())`, [id])
    .then(() => change("", `INSERT INTO auth."member" (id, "organizationId", "userId", role, "createdAt") VALUES ($1, $2, $3, 'reviewer', now())`, [crypto.randomUUID(), id, RAE]));
  for (const m of [one, two]) await org(m.companyId);
  const email = `${RAE}@example.com`;
  for (const m of [one, two]) {
    await age(61);
    await rae.form("/sign-in", { email, next: m.path });
    const code = /\b\d{6}\b/.exec(letters.at(-1)!)![0];
    expect((await rae.form("/sign-in", { email, code, next: m.path })).headers.get("location")).toBe(m.path);
    expect((await rae.form(m.path, m.yes)).status).toBe(200);
    expect(await m.status()).not.toBe("PENDING");
  }
});
