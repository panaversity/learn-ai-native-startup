// Why: a founder decides how to live for a year from these sums. Each expected number was worked out by hand.
import { describe, expect, it } from "vitest";
import { type Assumptions, breakEven, type Cap, forecast, perShop, raise, runway, SCENARIOS } from "../../reports/financial-model.ts";

const a = (value: number) => ({ value, label: "assumed" as const, why: "a test" });
const base = (o: Partial<Assumptions> = {}): Assumptions => ({
  price: a(100), directCost: a(40), paymentFee: a(0.05), newShops: { value: [1, 1, 0], label: "assumed", why: "a test" }, lostPerMonth: a(0), costToWin: a(0),
  catchUpMonths: a(0), catchUpPrice: a(0), catchUpCost: a(0), trainingFrom: a(99), trainingPerMonth: a(0), trainingPrice: a(0), trainingCost: a(0),
  founder: a(0), platform: a(20), tools: a(10), once: a(0), cash: a(1000), reviewHours: a(1), catchUpHours: a(1), expertHours: a(100), ...o,
});

describe("the year", () => {
  it("one shop leaves the price, less the payment company's share and the direct cost", () => expect(perShop(base())).toBe(55));
  it("adds shops, takes fixed costs off, and carries the cash on", () => {
    const m = forecast(base());
    expect(m.map((x) => x.shops)).toEqual([1, 2, 2]);
    expect(m.map((x) => x.contribution)).toEqual([55, 110, 110]);
    expect(m.map((x) => x.cash)).toEqual([1025, 1105, 1185]);
  });
  it("shops that leave are gone before new ones come", () => expect(forecast(base({ lostPerMonth: a(0.5), newShops: { ...base().newShops, value: [4, 0, 2] } })).map((x) => x.shops)).toEqual([4, 2, 3]));
  it("keeps the three routes apart, and training waits until there is something to teach from", () => {
    const m = forecast(base({ catchUpMonths: a(2), catchUpPrice: a(50), catchUpCost: a(20), trainingFrom: a(2), trainingPerMonth: a(1), trainingPrice: a(300), trainingCost: a(100) }));
    expect(m.map((x) => [x.services, x.recurring, x.training])).toEqual([[100, 100, 0], [100, 200, 300], [0, 200, 300]]);
    // Month 2: 2 shops × 55, 2 old months × (50 - 2.50 - 20), one training × (300 - 15 - 100)
    expect(m[1]!.contribution).toBe(110 + 55 + 185);
  });
  it("what it costs to win a shop is paid in the month it comes, and one-off costs in the first", () => expect(forecast(base({ costToWin: a(30), once: a(200) })).map((x) => x.cash)).toEqual([795, 845, 925]));
  it("an accountant's hours end the growth, whatever we sell", () => {
    const m = forecast(base({ expertHours: a(3), newShops: { ...base().newShops, value: [2, 5, 5] }, catchUpMonths: a(1), catchUpPrice: a(50) }));
    expect(m.map((x) => x.shops)).toEqual([2, 3, 3]);
    expect(m.map((x) => x.services)).toEqual([50, 0, 0]); // the hours that monthly closes leave over
    expect(m.map((x) => x.turnedAway)).toEqual([0, 4, 5]);
  });
});

describe("break-even and runway", () => {
  it("break-even is a whole number of shops, rounded up", () => {
    expect(breakEven(base())).toBe(1); // 30 / 55
    expect(breakEven(base({ founder: a(80) }))).toBe(2); // exactly 110 / 55
    expect(breakEven(base({ founder: a(81) }))).toBe(3);
  });
  it("is never reached if a shop costs more than it pays", () => expect(breakEven(base({ directCost: a(95) }))).toBe(Infinity));
  it("runway ends in the first month that the cash doesn't cover", () => {
    const poor = base({ cash: a(100), founder: a(70), newShops: { ...base().newShops, value: [0, 0, 0] } });
    expect(runway(poor)).toEqual({ months: 1, endsWithin: true }); // 100 a month: nothing left after one, short in the second
  });
  it("past the year it goes on at the last month's rate, or has no end if the last month earned", () => {
    expect(runway(base({ cash: a(1000), founder: a(70), newShops: { ...base().newShops, value: [0, 0, 0] } }))).toEqual({ months: 10, endsWithin: false });
    expect(runway(base())).toEqual({ months: Infinity, endsWithin: false });
  });
  it("refuses a negative or missing assumption, and one without a reason", () => {
    for (const bad of [{ price: a(-1) }, { cash: a(Number.NaN) }, { founder: { ...a(1), why: "" } }]) expect(() => forecast(base(bad))).toThrow();
  });
});

describe("dilution", () => {
  const start: Cap = { "founder": 0.8, "expert": 0.2 };
  const sum = (c: Cap) => Object.values(c).reduce((x, y) => x + y, 0);
  it("without a pool, everybody gives up the investor's share alike", () => {
    // 1 million into 4 million before: the investor has 20%
    const after = raise(start, { name: "round 1", preMoney: 4_000_000, amount: 1_000_000, pool: 0 });
    expect(after.founder).toBeCloseTo(0.64); expect(after.expert).toBeCloseTo(0.16); expect(after["round 1"]).toBeCloseTo(0.2);
  });
  it("a pool is a share after the round, and the owners before it pay for it", () => {
    const after = raise(start, { name: "round 1", preMoney: 4_000_000, amount: 1_000_000, pool: 0.1 });
    expect(after["round 1"]).toBeCloseTo(0.2); expect(after.pool).toBeCloseTo(0.1); expect(after.founder).toBeCloseTo(0.56); expect(sum(after)).toBeCloseTo(1);
  });
  it("two more rounds dilute the first investor too, and the pool is only filled up", () => {
    const one = raise(start, { name: "round 1", preMoney: 4_000_000, amount: 1_000_000, pool: 0.1 });
    const two = raise(one, { name: "round 2", preMoney: 16_000_000, amount: 4_000_000, pool: 0.1 });
    // 20% new, 10% pool: 70% is left for those who held 90%
    expect(two.founder).toBeCloseTo(0.56 * (0.7 / 0.9)); expect(two["round 1"]).toBeCloseTo(0.2 * (0.7 / 0.9)); expect(two.pool).toBeCloseTo(0.1); expect(sum(two)).toBeCloseTo(1);
    const three = raise(two, { name: "round 3", preMoney: 45_000_000, amount: 5_000_000, pool: 0 });
    expect(three.pool).toBeCloseTo(0.09); expect(sum(three)).toBeCloseTo(1); // no top-up: it shrinks like the rest
  });
  it("refuses shares that don't add up, a name used twice and a round that takes all", () => {
    expect(() => raise({ founder: 0.5 }, { name: "r", preMoney: 1, amount: 1, pool: 0 })).toThrow("add up");
    expect(() => raise(start, { name: "expert", preMoney: 1, amount: 1, pool: 0 })).toThrow("already");
    expect(() => raise(start, { name: "r", preMoney: 1, amount: 9, pool: 0.2 })).toThrow("nothing");
  });
});

describe("our own scenarios", () => {
  it("cover twelve months each, and say where every number is from", () => {
    expect(Object.keys(SCENARIOS)).toEqual(["slow", "expected", "fast"]);
    for (const s of Object.values(SCENARIOS)) {
      expect(forecast(s)).toHaveLength(12);
      // Nothing is measured before a real shop paid. Whoever changes a label changes this line too.
      expect(new Set(Object.values(s).map((x) => x.label))).toEqual(new Set(["assumed"]));
    }
  });
});
