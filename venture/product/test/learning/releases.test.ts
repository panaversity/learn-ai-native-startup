// Why: a lesson that makes the worker worse must reach few jobs, be noticed by code, and go in one step.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import page from "../../docs/releases.md?raw";
import { conversationName } from "../../src/conversations.ts";
import { database, type Query } from "../../src/db.ts";
import { CANARY, compare, finding, inCanary, make, type Manifest, promote, releaseFor, rollBack, watchCanary } from "../../src/learning/releases.ts";
import { retire } from "../../src/learning/memory.ts";
import { plan, resetPlan } from "../script.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const owner = <T>(companyId: string, work: (q: Query) => Promise<T>) => database(env.OWNER_URL).tx(companyId, work);
const shop = async () => (await seed(demoShop())).companyId;
const lesson = (companyId: string, id: string, body = `Wrapping is supplies, ${id}`) => owner(companyId, async (q) => {
  await q("INSERT INTO candidates (company_id, candidate_id, dream_id, kind, body, evidence, proposer, status, why, gate, approved_by) VALUES ($1, $2, 'd', 'lesson', $3, '{}', 'x', 'approved', 'Better in 4 of 6', '{}', 'founder')", [companyId, id, body]);
  await q("INSERT INTO memory (company_id, memory_id, candidate_id, body) VALUES ($1, $2, $2, $3)", [companyId, id, body]);
});
const release = (companyId: string) => owner(companyId, (q) => make(q, companyId, "founder", "a test", ["rule.md@1"]));
const go = (companyId: string, pass = true) => owner(companyId, (q) => promote(q, companyId, pass));
const back = (companyId: string) => owner(companyId, (q) => rollBack(q, companyId));
/** Finished jobs with a release, `bad` of them corrected. */
let n = 0;
const judged = (companyId: string, of: number | null, good: number, bad: number) => owner(companyId, async (q) => { for (let i = 0; i < good + bad; i += 1) await q(
  "INSERT INTO experience (company_id, experience_id, correlation_id, work, worker, worker_version, asked, did, judged, signals, cost_usd, held_out, release) VALUES ($1, $2, $2, 'message', 'bookkeeper', 1, '', '', $3, '[]', 0.01, false, $4)", [companyId, `m${n += 1}`, i < bad ? "corrected" : "accepted", of]); });
const states = (companyId: string) => rows<{ release: number; status: string }>(companyId, "SELECT release, status FROM releases ORDER BY release");
async function promoted(companyId: string, id: string) { await lesson(companyId, id); const r = await release(companyId); await judged(companyId, r, 5, 0); await go(companyId); return r; }

describe("a release", () => {
  it("says what is in it, how that was gated and what was shared, and nobody can change it", async () => {
    const companyId = await shop();
    await lesson(companyId, "a");
    expect(await release(companyId)).toBe(1);
    const [{ manifest }] = (await rows<{ manifest: Manifest }>(companyId, "SELECT manifest FROM releases")) as [{ manifest: Manifest }];
    expect(manifest).toMatchObject({ lessons: [{ memory_id: "a", version: 1, body: "Wrapping is supplies, a", gate: "Better in 4 of 6" }], shared: { rules: ["rule.md@1"] }, why: "a test" });
    expect(manifest.shared.workers).toContain("bookkeeper@1");
    await expect(owner(companyId, (q) => q("UPDATE releases SET manifest = '{}' WHERE company_id = $1", [companyId]))).rejects.toThrow("A release never changes");
    await expect(appDb().tx(companyId, (q) => q("UPDATE releases SET manifest = '{}'"))).rejects.toThrow(/permission denied/);
    await expect(appDb().tx(companyId, (q) => q("UPDATE releases SET status = 'current'"))).rejects.toThrow("Only a person lets a release in");
    await expect(release(companyId)).rejects.toThrow(/being tried already/);
  });

  it("a canary gets about one job in ten of its own shop, always the same ones, and none of another's", async () => {
    const [a, b] = [await shop(), await shop()];
    await lesson(a, "a");
    await release(a);
    const ids = Array.from({ length: 400 }, (_, i) => `chat:${i}`);
    const got = await appDb().tx(a, async (q) => { const all = []; for (const id of ids) all.push(await releaseFor(q, a, id)); return all; });
    const share = got.filter((r) => r?.release === 1).length;
    expect(share).toBeGreaterThan(400 / CANARY.oneIn / 2);
    expect(share).toBeLessThan((400 / CANARY.oneIn) * 1.8);
    expect(await appDb().tx(a, (q) => releaseFor(q, a, ids[got.findIndex(Boolean)]!))).toMatchObject({ release: 1 });
    for (const id of ids.filter((_, i) => got[i])) expect(await appDb().tx(b, (q) => releaseFor(q, b, id))).toBeNull();
    for (const id of ids.filter((_, i) => got[i])) expect(await appDb().tx(b, (q) => releaseFor(q, a, id))).toBeNull(); // named by mistake: the wall holds
  });

  it("a job in the canary reads the lesson and is written down with its release, and the others are without", async () => {
    const companyId = await shop();
    await lesson(companyId, "a");
    await release(companyId);
    const which = async (want: boolean) => { for (let i = 0; ; i += 1) if ((await inCanary(`${companyId}:1:c${i}:m`)) === want) return `c${i}`; };
    resetPlan([{ text: "Supplies." }]);
    for (const want of [true, false]) {
      const id = await which(want);
      const chat = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, id));
      await chat.receive("olive", { id: "m", text: "Where does wrapping go?" });
      await chat.result("m");
      expect(plan.prompt.includes("Wrapping is supplies, a")).toBe(want);
      expect(await rows(companyId, `SELECT release FROM assignments WHERE conversation_id = '${id}'`)).toEqual([{ release: want ? 1 : null }]);
    }
  });
});

describe("taking it back", () => {
  it("code takes a canary back that people correct more often, and leaves one that does no worse, or was hardly judged", async () => {
    const [bad, fine, early] = [await shop(), await shop(), await shop()];
    for (const c of [bad, fine, early]) { await lesson(c, "a"); await release(c); await judged(c, null, 9, 1); }
    await judged(bad, 1, 3, 2);
    await judged(fine, 1, 5, 0);
    await judged(early, 1, 0, 4);
    for (const c of [bad, fine, early]) await watchCanary(env, c);
    expect(await rows(bad, "SELECT status, ended_by, why FROM releases")).toEqual([{ status: "rolled_back", ended_by: "code", why: "People corrected 2 of its 5 judged jobs, and 1 of 10 without it" }]);
    expect(await states(fine)).toEqual([{ release: 1, status: "canary" }]);
    expect(await states(early)).toEqual([{ release: 1, status: "canary" }]);
    expect(finding((await appDb().tx(early, (q) => compare(q, early)))!)).toBe("too early");
    await expect(go(early)).rejects.toThrow(/Too early: 4 judged jobs, and it needs 5/);
  });

  it("nothing is promoted while the privacy canaries fail, or when a lesson holds somebody's address", async () => {
    const companyId = await shop();
    await lesson(companyId, "a", "Send questions to zanele.canary@example.com");
    await judged(companyId, await release(companyId), 5, 0);
    await expect(go(companyId, false)).rejects.toThrow(/privacy canaries fail/);
    await expect(go(companyId)).rejects.toThrow(/holds something it may not/);
    expect(await states(companyId)).toEqual([{ release: 1, status: "canary" }]);
  });

  it("by hand, one step puts the release before back in place, word for word", async () => {
    const companyId = await shop();
    await promoted(companyId, "a");
    await promoted(companyId, "b");
    expect(await states(companyId)).toEqual([{ release: 1, status: "replaced" }, { release: 2, status: "current" }]);
    expect(await rows(companyId, "SELECT DISTINCT status FROM candidates")).toEqual([{ status: "released" }]);
    expect(await back(companyId)).toBe("Release 2 is taken back. Release 1 does the work again");
    expect((await appDb().tx(companyId, (q) => releaseFor(q, companyId, "any")))).toEqual({ release: 1, lessons: [expect.objectContaining({ memory_id: "a", body: "Wrapping is supplies, a" })] });
    expect(await back(companyId)).toMatch(/reads no lessons now/);
    await expect(back(companyId)).rejects.toThrow(/no release/);
  });

  it("a lesson that is retired is read by nobody, whatever release it is in", async () => {
    const companyId = await shop();
    await promoted(companyId, "a");
    await owner(companyId, (q) => retire(q, companyId, "a"));
    resetPlan([{ text: "Yes." }]);
    const chat = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, "x"));
    await chat.receive("olive", { id: "m", text: "Where does wrapping go?" });
    await chat.result("m");
    expect(plan.prompt).not.toContain("Wrapping is supplies");
  });
});

it("the page says the numbers the code uses", () => {
  for (const s of [`one job in **${CANARY.oneIn}**`, `**${CANARY.enough}** judged jobs`, `**${CANARY.worse * 100}** in a hundred`]) expect(page).toContain(s);
});
