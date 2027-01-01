// Why: a price will rest on these numbers. They must add up, hide nothing, and come from rows and not from memory.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { inWords, readMonths, reconcile, statement, type Rates, type ShopMonth, type Used } from "../../reports/contribution.ts";
import { floor, ltv, outcomes, payback } from "../../reports/sensitivity.ts";
import { database } from "../../src/db.ts";
import { insertUsage } from "../../src/usage.ts";
import { appDb, demoShop, seed } from "../seed.ts";

const rate = (value: number) => ({ value, label: "billed" as const });
const RATES: Rates = { reviewerPerHour: rate(40), runtimePerMonth: rate(10), privacyFilterPerMonth: rate(15), workersPerMonth: { closer: rate(5) }, platformPerMonth: rate(25) };
const used = (over: Partial<Used> = {}): Used => ({ worker: "closer", revenue: 150, disputed: 0, model: 1, unpriced: 0, steps: 10, modelCalls: 5, reviewMinutes: 60, reviewsWithoutMinutes: 0, signedMonths: 1, ...over });
const shop = (...u: Used[]): ShopMonth => ({ counted: true, used: u });

describe("the statement", () => {
  it("one shop, by hand: 150 - 1 - 10 - 15 - 40 = 84, then less 5 and 25", () => {
    const { total, workers } = statement("2026-11", [shop(used())], RATES);
    expect(total).toEqual({ revenue: 150, model: 1, runtime: 10, privacyFilter: 15, review: 40, contribution1: 84, workers: 5, platform: 25, contribution2: 54 });
    expect(workers.closer).toMatchObject({ contribution1: 84, contribution2: 79 });
  });

  it("shares a bill by what caused it, and the shares add up to it", () => {
    const s = statement("2026-11", [shop(used({ steps: 30, modelCalls: 0 })), shop(used({ steps: 10, modelCalls: 4 })), shop()], RATES);
    expect(s.shops.map((l) => [l.runtime, l.privacyFilter]).sort()).toEqual([[0, 0], [2.5, 15], [7.5, 0]]);
    expect(s.shops.reduce((n, l) => n + l.contribution1, 0)).toBeCloseTo(s.total.contribution1);
    expect(Object.values(s.workers).reduce((n, l) => n + l.contribution1, 0)).toBeCloseTo(s.total.contribution1);
  });

  it("a month in which nobody did anything still costs the bills", () => {
    expect(statement("2026-11", [], RATES).total).toMatchObject({ contribution1: -25, contribution2: -55 });
  });

  it("says what makes it look better than it is, and names no shop", () => {
    const text = inWords(statement("2026-11", [shop(used({ unpriced: 2, reviewsWithoutMinutes: 1, disputed: 150 }))], RATES), RATES);
    for (const said of ["2 model calls have no price", "nobody wrote down the minutes", "Still disputed", "**Review time**"]) expect(text).toContain(said);
  });

  it("a bill more than five percent away has to be explained", () => {
    const s = statement("2026-11", [shop(used({ model: 1 }))], RATES);
    expect(reconcile(s, { model: 1.04, runtime: 12, platform: 0 }).map((d) => [d.line, d.explain])).toEqual([["model", false], ["runtime", true], ["platform", true]]);
  });
});

describe("from the rows", () => {
  it("counts a job with its worker, a month's charge once, a credit not at all, and nothing of another month or shop", async () => {
    const [mine, theirs] = [await seed(demoShop()), await seed(demoShop())];
    const write = (companyId: string) => database(env.OWNER_URL).tx(companyId, async (q) => {
      const tokens = (costUsd: number | null) => ({ model: "m", input: 1, cacheRead: 0, cacheWrite: 0, output: 1, costUsd });
      const by = { worker: "closer", workerVersion: 1 };
      await insertUsage(q, companyId, { key: "1", correlationId: "c1", job: "j", part: "model", work: "close", by, tokens: tokens(0.5) });
      await insertUsage(q, companyId, { key: "2", correlationId: "c1", job: "j", part: "model", work: "close", by, tokens: tokens(null) });
      await insertUsage(q, companyId, { key: "3", correlationId: "c1", job: "j", part: "review", work: "close_month", review: { outcome: "accepted", minutes: 30 } });
      await insertUsage(q, companyId, { key: "4", correlationId: "c2", job: "app:record_expense", part: "call", work: "record_expense" });
      await insertUsage(q, companyId, { key: "5", correlationId: "c0", job: "j", part: "model", work: "close", by, tokens: tokens(9) });
      await q("UPDATE usage SET at = '2031-05-10' WHERE usage_key <> '5'");
      await q("UPDATE usage SET at = '2031-04-30T23:59:59Z' WHERE usage_key = '5'");
      for (const [period, outcome] of [["2031-04", null], ["2031-03", "upheld"]] as const) await q("INSERT INTO charges (company_id, period, proposal_id, correlation_id, band, bank_lines, amount, currency, accepted_at, disputed_at, dispute_outcome, decided_at, off) VALUES ($1, $2, 'p', 'c1', 'small', 3, 150, 'USD', '2031-05-10', CASE WHEN $3::text IS NULL THEN NULL ELSE now() END, $3, CASE WHEN $3::text IS NULL THEN NULL ELSE now() END, CASE WHEN $3::text IS NULL THEN 0 ELSE 150 END)", [companyId, period, outcome]);
    });
    await write(mine.companyId);
    const only = async () => (await readMonths(appDb(), "2031-05")).filter((s) => s.used.length);
    const one = await only();
    expect(one).toEqual([{ counted: false, used: [
      { worker: "closer", revenue: 150, disputed: 0, model: 0.5, unpriced: 1, steps: 3, modelCalls: 2, reviewMinutes: 30, reviewsWithoutMinutes: 0, signedMonths: 2 },
      { worker: null, revenue: 0, disputed: 0, model: 0, unpriced: 0, steps: 1, modelCalls: 0, reviewMinutes: 0, reviewsWithoutMinutes: 0, signedMonths: 0 },
    ] }]);
    await write(theirs.companyId);
    expect(await only()).toEqual([one[0], one[0]]); // Tenant isolation: each shop's month is its own
    expect(JSON.stringify(await only())).not.toContain(mine.companyId);
  });
});

describe("if a number is wrong", () => {
  it("the checking matters, and the model hardly does", () => {
    const at = Object.fromEntries(outcomes(150).map((o) => [o.name, o.contribution]));
    const base = at["The month as we guess it"]!;
    expect(base - at["Checking takes 3 hours"]!).toBeCloseTo(80);
    expect(base - at["Four times the context in every call"]!).toBeLessThan(2);
  });
  it("floor, payback and lifetime are what they say", () => {
    expect([floor(42, 0.5), floor(42, 0.7)].map((n) => Math.round(n))).toEqual([84, 140]);
    expect([payback(300, 100), payback(300, 0), ltv(100, 0.05)]).toEqual([3, Infinity, 2000]);
  });
});
