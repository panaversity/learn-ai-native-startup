// Why: a report that counts wrongly is worse than none. These check it against the definitions in metrics.md.
import { describe, expect, it } from "vitest";
import { readShops, report, type Job, type Shop, weekOf, inWords } from "../../src/weekly-report.ts";
import { env } from "cloudflare:workers";
import { database } from "../../src/db.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const DAY = 86_400_000;
const OPENED = new Date("2026-09-07T10:00:00Z"); // a Monday
const day = (n: number) => new Date(OPENED.getTime() + n * DAY);
const shop = (over: Partial<Shop> = {}): Shop => ({ companyId: "s", counted: true, openedAt: OPENED, signed: [], actions: [], jobs: [], ...over });
const job = (over: Partial<Job> = {}): Job => ({ started: day(1), costUsd: 0.01, closes: false, outcome: null, decidedAt: null, minutes: null, ...over });
/** The one cohort, as it stands in the week that holds this day. */
const cohortAt = (n: number, ...shops: Shop[]) => report(shops, weekOf(day(n))).cohorts[0]!;

describe("windows", () => {
  it("one that isn't over counts neither for nor against", () => {
    const quiet = shop();
    expect(cohortAt(0, quiet)).toMatchObject({ day7: { yes: 0, of: 0 }, activated: { of: 0 }, day30: { of: 0 }, day60: { of: 0 } });
    expect(cohortAt(14, quiet)).toMatchObject({ day7: { yes: 0, of: 1 }, activated: { of: 0 } });
    expect(cohortAt(21, quiet)).toMatchObject({ activated: { yes: 0, of: 1 }, day30: { of: 0 } });
    expect(cohortAt(66, quiet)).toMatchObject({ day30: { yes: 0, of: 1 }, day60: { of: 0 } });
    expect(cohortAt(96, quiet)).toMatchObject({ day60: { yes: 0, of: 1 } });
  });

  it.each([[6.9, 0], [7, 1], [13.9, 1], [14, 0]])("an action on day %s counts for Day 7: %s", (n, yes) => {
    expect(cohortAt(30, shop({ actions: [day(n)] })).day7).toEqual({ yes, of: 1 });
  });

  it("activation is the first signed month within 21 days", () => {
    expect(cohortAt(40, shop({ signed: [day(21)] })).activated).toEqual({ yes: 1, of: 1 });
    expect(cohortAt(40, shop({ signed: [day(21.1)] })).activated).toEqual({ yes: 0, of: 1 });
  });

  it("Day 30 needs another month within 45 days of the first, and a shop never activated is lost", () => {
    expect(cohortAt(120, shop({ signed: [day(10), day(55)] })).day30).toEqual({ yes: 1, of: 1 });
    expect(cohortAt(120, shop({ signed: [day(10), day(55.1)] })).day30).toEqual({ yes: 0, of: 1 });
    expect(cohortAt(120, shop({ signed: [day(30), day(40)] })).day30).toEqual({ yes: 0, of: 1 });
    expect(cohortAt(120, shop({ signed: [day(10), day(40), day(85)] })).day60).toEqual({ yes: 1, of: 1 });
    expect(cohortAt(120, shop({ signed: [day(10), day(40), day(85.1)] })).day60).toEqual({ yes: 0, of: 1 });
  });
});

describe("the week's jobs", () => {
  it("undecided isn't accepted, and a decision counts in its own week", () => {
    const jobs = [
      job({ outcome: "accepted", decidedAt: day(2) }), job({ outcome: "corrected", decidedAt: day(2), closes: true, minutes: 40 }), job(),
      job({ outcome: "accepted", decidedAt: day(9), closes: true, minutes: 20 }),
    ];
    expect(report([shop({ jobs })], weekOf(day(0)))).toMatchObject({ jobs: 4, closes: 2, accepted: 1, decided: 2, notDecided: 1, minutes: 40, minutesGiven: 1, monthsDecided: 1, costPerJob: 0.01 });
    expect(report([shop({ jobs })], weekOf(day(9)))).toMatchObject({ jobs: 0, accepted: 1, decided: 1, acceptedEver: 2, decidedEver: 3, minutes: 20 });
  });

  it("a job whose model has no price is named, and never counted as free", () => {
    const r = report([shop({ jobs: [job({ costUsd: null }), job({ costUsd: 0.03 })] })], weekOf(day(0)));
    expect(r).toMatchObject({ costPerJob: 0.03, unpriced: 1 });
    expect(inWords(r, 0)).toContain("1 jobs left out");
  });

  it("a month's model cost is the highest shop's, for the calendar month the week ends in", () => {
    const shops = [shop({ jobs: [job({ started: day(0), costUsd: 9 }), job({ started: day(30), costUsd: 1 })] }), shop({ jobs: [job({ started: day(25), costUsd: 1.5 }), job({ started: day(31), costUsd: 0.75 })] })];
    expect(report(shops, weekOf(day(32)))).toMatchObject({ month: "2026-10", dearestShop: 2.25 });
  });

  it("small numbers are written as counts, never as a percentage", () => {
    const text = inWords(report([shop({ jobs: [job({ outcome: "accepted", decidedAt: day(1) })] })], weekOf(day(0))), 5);
    expect(text).toContain("**1 of 1**");
    expect(text).not.toContain("%");
    expect(text).toContain("5 shops that are made up");
  });
});

describe("reading it from the database", () => {
  const owner = (companyId: string, sql: string) => database(env.OWNER_URL).tx(companyId, (q) => q(sql));
  const mine = async (companyId: string, until: Date) => (await readShops(appDb(), until)).find((s) => s.companyId === companyId);

  it("a shop isn't counted until somebody says so, and one that opened later isn't there", async () => {
    const { companyId } = await seed(demoShop());
    expect(await mine(companyId, new Date(Date.now() + DAY))).toMatchObject({ counted: false, signed: [], jobs: [] });
    expect(await mine(companyId, new Date(Date.now() - DAY))).toBeUndefined();
    await expect(rows(companyId, "UPDATE companies SET counted = true")).rejects.toThrow(/permission denied/); // never by the app itself
  });

  it("a job is one ID, one correction corrects it, and the schedule is no person", async () => {
    const { companyId } = await seed(demoShop());
    const row = (key: string, id: string, part: string, more = "NULL, 0.01, NULL, NULL") => `('${companyId}', '${key}', '${id}', 'j', '${part}', 'message', ${more})`;
    await owner(companyId, `INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work, model, cost_usd, outcome, review_minutes) VALUES
      ${row("1", "a", "model", "'m', 0.01, NULL, NULL")}, ${row("2", "a", "model", "'m', 0.02, NULL, NULL")},
      ${row("3", "a", "review", "NULL, 0, 'corrected', 5")}, ${row("4", "a", "review", "NULL, 0, 'accepted', 3")},
      ${row("5", "b", "model", "'m', NULL, NULL, NULL")}`);
    await owner(companyId, `INSERT INTO matters VALUES ('${companyId}', '2026-11', 'olive', 1, 'starting')`);
    await owner(companyId, `INSERT INTO jobs (company_id, job_id, matter_id, run, member_id, status, by_person) VALUES ('${companyId}', 'j1', '2026-11', 1, 'olive', 'starting', false)`);
    const s = (await mine(companyId, new Date(Date.now() + DAY)))!;
    expect(s.actions).toEqual([]);
    expect(s.jobs).toHaveLength(2);
    expect(s.jobs.find((j) => j.costUsd !== null)).toMatchObject({ costUsd: 0.03, outcome: "corrected", minutes: 8 });
    expect(s.jobs.find((j) => j.costUsd === null)).toMatchObject({ outcome: null });
  });
});
