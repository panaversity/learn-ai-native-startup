// Why: we decide by these numbers on a Monday morning. They must come by themselves, once, name no shop, and hide nothing.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Rates, statement } from "../../reports/contribution.ts";
import { database } from "../../src/db.ts";
import { type Letter, mail } from "../../src/email.ts";
import { onSchedule, type Work } from "../../src/events.ts";
import { brief, type Facts, movedMost, overTheLimit, tellFounders, weekToTell } from "../../src/founder-brief.ts";
import { report, type Shop } from "../../src/weekly-report.ts";
import { appDb, demoShop, seed } from "../seed.ts";

const rate = (value: number) => ({ value, label: "billed" as const });
const RATES: Rates = { reviewerPerHour: rate(40), runtimePerMonth: rate(0), privacyFilterPerMonth: rate(0), workersPerMonth: {}, platformPerMonth: rate(25) };
const MONDAY = new Date("2026-12-14T00:00:00Z");
const BEFORE = new Date("2026-12-07T00:00:00Z");
const job = (day: string, outcome: "accepted" | "corrected", minutes = 40, costUsd = 0.5) => ({ started: new Date(day), costUsd, closes: true, outcome, decidedAt: new Date(day), minutes });
const shop = (jobs: Shop["jobs"]): Shop => ({ companyId: "secret-id", counted: true, openedAt: new Date("2026-10-01"), signed: [], actions: [], jobs });
const facts = (jobs: Shop["jobs"], over: Partial<Facts> = {}, revenue = 150, reviewMinutes = 40): Facts => {
  const shops = [shop(jobs)];
  const used = { worker: null, revenue, disputed: 0, model: 1, unpriced: 0, steps: 1, modelCalls: 1, reviewMinutes, reviewsWithoutMinutes: 0, signedMonths: 1 };
  return { now: report(shops, MONDAY), before: report(shops, BEFORE), month: statement("2026-11", [{ counted: true, used: [used] }], RATES), opened: 1, signedOnce: 1, paying: 1, late: 0, notCounted: 2, ...over };
};
const THIS = "2026-12-15T10:00:00Z";
const LAST = "2026-12-08T10:00:00Z";

describe("what it says", () => {
  it("a quiet week is quiet", () => {
    const f = facts([job(THIS, "accepted")]);
    expect(overTheLimit(f)).toEqual([]);
    expect(brief(f)).toContain("Nothing is over a limit");
  });

  it("rings for each limit we wrote down, and only for that one", () => {
    const four = (outcome: "accepted" | "corrected", minutes?: number, cost?: number) => Array(4).fill(job(THIS, outcome, minutes, cost));
    expect(overTheLimit(facts(four("corrected")))).toEqual([expect.stringContaining("0 of 4")]);
    expect(overTheLimit(facts([job(THIS, "corrected")]))).toEqual([]); // one job proves nothing
    expect(overTheLimit(facts(four("accepted", 61)))).toEqual([expect.stringContaining("61 minutes")]);
    expect(overTheLimit(facts(four("accepted", 60)))).toEqual([]);
    expect(overTheLimit(facts(four("accepted", 40, 0.6)))).toEqual([expect.stringContaining("$2.40")]);
    expect(overTheLimit(facts([], {}, 150, 180))).toEqual([expect.stringContaining("less than half")]);
    expect(overTheLimit(facts([], { late: 1 }))).toEqual([expect.stringContaining("1 shop")]);
  });

  it("finds what moved most, and doesn't compare with nothing", () => {
    const f = facts([job(LAST, "accepted", 40, 1), job(THIS, "accepted", 50, 0.1)]);
    expect(movedMost(f.now, f.before)).toBe("Model cost, all jobs: $1.00 the week before, $0.10 now");
    const empty = facts([]);
    expect(movedMost(empty.now, empty.before)).toBeNull();
  });

  it("before the first shop it says so, and shows no zeros as if they were news", () => {
    const text = brief({ ...facts([]), now: report([], MONDAY), before: report([], BEFORE), opened: 0 });
    expect(text).toContain("No shop that counts has opened yet");
    expect(text).toContain("2 made-up, own or friends' shops");
    expect(text).not.toContain("Revenue");
  });
});

describe("how it comes", () => {
  const sent: Letter[] = [];
  const inbox = { ...env, ALERT_EMAIL: "founder@example.com" } as unknown as Env;
  const kept = (week: string) => appDb().tx("", (q) => q<{ body: string; sent_at: Date | null }>("SELECT * FROM founder_briefs WHERE week = $1", [week]));
  beforeEach(() => { sent.length = 0; vi.spyOn(mail, "send").mockImplementation(async (_, letter) => void sent.push(letter)); });
  afterEach(() => vi.restoreAllMocks());

  it("by the schedule, for the week that is over, also when we missed the Monday", async () => {
    expect(weekToTell(new Date("2026-12-21T06:00:00Z"))).toBe("2026-12-14");
    expect(weekToTell(new Date("2026-12-23T06:00:00Z"))).toBe("2026-12-14");
    expect(weekToTell(new Date("2026-12-20T06:00:00Z"))).toBe("2026-12-07");
    const work: Work[] = [];
    await onSchedule({ ...env, EVENTS: { send: async (w: Work) => void work.push(w), sendBatch: async (all: Iterable<{ body: Work }>) => void work.push(...[...all].map((m) => m.body)) } } as unknown as Env, "0 6 * * *", new Date("2026-12-21T06:00:00Z"));
    expect(work.filter((w) => w.kind === "founder_brief")).toEqual([{ kind: "founder_brief", week: "2026-12-14" }]);
  });

  it("once, however often it is asked for. If the mail fails, it comes later with the same words", async () => {
    const week = "2026-06-01";
    vi.mocked(mail.send).mockRejectedValueOnce(new Error("no mail"));
    await expect(tellFounders(inbox, week)).rejects.toThrow("no mail");
    const [first] = await kept(week);
    expect(first!.sent_at).toBeNull();
    for (let i = 0; i < 3; i++) await tellFounders(inbox, week);
    expect(sent).toEqual([{ to: "founder@example.com", subject: `CloseBook: the week from ${week}`, text: first!.body }]);
  });

  it("Tenant isolation: read shop by shop, and no name, ID or word of a shop comes out", async () => {
    const a = await seed({ ...demoShop(), name: "QUILLWORT Stores" } as never);
    const b = await seed(demoShop());
    for (const { companyId } of [a, b]) await database(env.OWNER_URL).tx(companyId, async (q) => {
      await q("UPDATE companies SET counted = true, opened_at = '2026-04-01', name = 'QUILLWORT Stores'");
      await q("INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work, model, cost_usd, outcome, at) VALUES ($1, 'k', 'c', 'j', 'model', 'message', 'm', 0.25, NULL, '2026-05-06')", [companyId]);
    });
    await tellFounders(inbox, "2026-05-04");
    const [text] = [sent[0]!.text];
    expect(text).toMatch(/Jobs started: 2 \(0\)/);
    for (const secret of ["QUILLWORT", a.companyId, b.companyId, "olive", "rae"]) expect(text).not.toContain(secret);
    // Our login can't read two shops at once. If a sum over all ever came from one statement, it would be empty.
    expect(await appDb().tx("", (q) => q("SELECT 1 FROM usage"))).toEqual([]);
    // And no shop can read our numbers.
    expect(await appDb().tx(a.companyId, (q) => q("SELECT 1 FROM founder_briefs"))).toEqual([]);
  });
});
