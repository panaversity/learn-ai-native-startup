// Why: how long the money lasts, and what has to go right. Run: npm run finance [-- --cash 6000] [--founder 800]
// Your own cash and pay stay out of this public repo: give them on the command line. US dollars.
import { parseArgs } from "node:util";
import { baseCase, costOfJob } from "../../toolkit/cost-model/model.ts";
import { OLD_PRICE_USD } from "./contribution.ts";
import rates from "./rates.json" with { type: "json" };

export type Assumed<T = number> = { value: T; label: "measured" | "assumed"; why: string };
export type Assumptions = {
  // Recurring: a month that the accountant signed
  price: Assumed; directCost: Assumed; paymentFee: Assumed; newShops: Assumed<number[]>; lostPerMonth: Assumed; costToWin: Assumed;
  // Services: a new shop's old months, brought up to date once
  catchUpMonths: Assumed; catchUpPrice: Assumed; catchUpCost: Assumed;
  // Training: for firms and their shops, once we have shops to teach from
  trainingFrom: Assumed; trainingPerMonth: Assumed; trainingPrice: Assumed; trainingCost: Assumed;
  // Whether anybody buys or not
  founder: Assumed; platform: Assumed; tools: Assumed; once: Assumed; cash: Assumed;
  // What one accountant can check
  reviewHours: Assumed; catchUpHours: Assumed; expertHours: Assumed;
};
export type Month = { shops: number; services: number; recurring: number; training: number; contribution: number; fixed: number; cash: number; turnedAway: number };

const cents = (n: number) => Math.round(n * 100) / 100;
function check(a: Assumptions): void {
  for (const [name, x] of Object.entries(a)) {
    if (!x.why) throw new Error(`${name} needs a reason`);
    if (![x.value].flat().every((v) => Number.isFinite(v) && v >= 0)) throw new Error(`${name} must be zero or more`);
  }
}
const left = (price: number, a: Assumptions, cost: number) => price * (1 - a.paymentFee.value) - cost;
/** What one shop leaves in one month: Contribution I, less the payment company. */
export const perShop = (a: Assumptions): number => cents(left(a.price.value, a, a.directCost.value));
const fixedOf = (a: Assumptions) => a.founder.value + a.platform.value + a.tools.value;

export function forecast(a: Assumptions): Month[] {
  check(a);
  let [shops, cash] = [0, a.cash.value];
  return a.newShops.value.map((wanted, i) => {
    const stayed = shops * (1 - a.lostPerMonth.value);
    const room = a.reviewHours.value ? a.expertHours.value / a.reviewHours.value : Infinity;
    const came = Math.max(0, Math.min(wanted, room - stayed));
    shops = stayed + came;
    // Monthly closes come first. Old months get the hours that are left.
    const spare = a.catchUpHours.value ? (a.expertHours.value - shops * a.reviewHours.value) / a.catchUpHours.value : Infinity;
    const old = Math.max(0, Math.min(came * a.catchUpMonths.value, spare));
    const taught = shops >= a.trainingFrom.value ? a.trainingPerMonth.value : 0;
    const contribution = shops * left(a.price.value, a, a.directCost.value) + old * left(a.catchUpPrice.value, a, a.catchUpCost.value) + taught * left(a.trainingPrice.value, a, a.trainingCost.value);
    const fixed = fixedOf(a);
    cash += contribution - fixed - came * a.costToWin.value - (i === 0 ? a.once.value : 0);
    return { shops, services: cents(old * a.catchUpPrice.value), recurring: cents(shops * a.price.value), training: cents(taught * a.trainingPrice.value), contribution: cents(contribution), fixed, cash: cents(cash), turnedAway: wanted - came };
  });
}
/** Shops that pay each month before the fixed costs are covered. Old months and training would come on top. */
export const breakEven = (a: Assumptions): number => (perShop(a) > 0 ? Math.ceil(cents(fixedOf(a) / perShop(a))) : Infinity);

/** Whole months that are paid for. After the forecast it goes on as in its last month. */
export function runway(a: Assumptions): { months: number; endsWithin: boolean } {
  const m = forecast(a);
  const short = m.findIndex((x) => x.cash < 0);
  if (short >= 0) return { months: short, endsWithin: true };
  const last = m.at(-1)!;
  const change = last.cash - (m.at(-2)?.cash ?? a.cash.value);
  return { months: change >= 0 ? Infinity : m.length + Math.floor(last.cash / -change), endsWithin: false };
}

// Who owns what ------------------------------------------------------------------------

/** Each owner's share, together 1. `pool` is shares kept for people we hire. */
export type Cap = Record<string, number>;
export type Round = { name: string; preMoney: number; amount: number; pool: number };
/** `pool` is its share after the round. If it has to grow, those who were there before pay for it, as investors usually ask. */
export function raise(before: Cap, r: Round): Cap {
  if (Math.abs(Object.values(before).reduce((x, y) => x + y, 0) - 1) > 1e-9) throw new Error("The shares don't add up to one");
  if (r.name in before || r.name === "pool") throw new Error(`${r.name} is already an owner`);
  const investor = r.amount / (r.preMoney + r.amount);
  const had = before.pool ?? 0;
  const pool = Math.max(r.pool, had * (1 - investor));
  const rest = 1 - investor - pool;
  if (!(rest > 0)) throw new Error("This leaves nothing for the owners before it");
  const after = Object.fromEntries(Object.entries(before).filter(([n]) => n !== "pool").map(([n, share]) => [n, (share * rest) / (1 - had)]));
  return { ...after, ...(pool > 0 && { pool }), [r.name]: investor };
}

// Our own numbers ------------------------------------------------------------------------

const assumed = <T>(value: T, why: string): Assumed<T> => ({ value, label: "assumed", why });
const job = costOfJob(baseCase);
const hourly = baseCase.reviewerPerHour.value;
const expected: Assumptions = {
  price: assumed(OLD_PRICE_USD, "An old placeholder. The price for the first shops is PKR 5,000, about $18: venture/docs/pricing.md"),
  directCost: assumed(cents(job.total), "Step 13's cost model. Nearly all of it is an hour of checking that nobody timed"),
  paymentFee: assumed(0.035, "What card payments often cost. Not looked up for a country"),
  newShops: assumed([0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3], "The first pilots pay from month 3. No channel is proven"),
  lostPerMonth: assumed(0.03, "One shop in 33 leaves each month"),
  costToWin: assumed(100, "Money only, such as a fee or a journey. Our hours are in the founder's pay"),
  catchUpMonths: assumed(2, "A new shop has two old months open"), catchUpPrice: assumed(200, "Dearer than a normal month, since papers are missing"),
  catchUpCost: assumed(cents(job.total - job.review + 1.5 * hourly), "The same work, with 90 minutes of checking"),
  trainingFrom: assumed(8, "Shops before we have something to teach from"), trainingPerMonth: assumed(0.5, "One every second month"), trainingPrice: assumed(300, "Half a day for a small firm"), trainingCost: assumed(40, "An hour of the accountant"),
  founder: assumed(800, "Ten hours a week at $20. Unpaid today, and never free"),
  platform: assumed(rates.platformPerMonth.value + rates.privacyFilterPerMonth.value, "rates.json: hosting that costs the same for one shop and for twenty"),
  tools: assumed(120, "AI subscription, mail, domain, bookkeeping of our own"),
  once: assumed(1500, "A lawyer for terms, and registering the company"),
  cash: assumed(6000, "A round number to show the sum. Give your own with --cash"),
  reviewHours: assumed(baseCase.reviewMinutes.value / 60, "Step 13's cost model"), catchUpHours: assumed(1.5, "As above"), expertHours: assumed(20, "One accountant beside other work: market.md"),
};
export const SCENARIOS: Record<"slow" | "expected" | "fast", Assumptions> = {
  slow: { ...expected, newShops: assumed([0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], "One shop a quarter, after four months of talks"), lostPerMonth: assumed(0.06, "Twice the expected"), costToWin: assumed(250, "Each one is harder to win"), trainingPerMonth: assumed(0, "Nobody asks for it") },
  expected,
  fast: { ...expected, newShops: assumed([0, 2, 2, 3, 4, 5, 5, 6, 6, 8, 8, 8], "Two accounting firms bring their shops"), lostPerMonth: assumed(0.02, "Firms stay"), costToWin: assumed(50, "One talk brings several"), trainingPerMonth: assumed(1, "Firms want their people taught"), expertHours: assumed(60, "Two more accountants, found in time") },
};

if (process.argv[1]?.endsWith("financial-model.ts")) {
  const { values } = parseArgs({ options: { cash: { type: "string" }, founder: { type: "string" } } });
  const own = (a: Assumptions): Assumptions => ({ ...a, ...(values.cash && { cash: { ...a.cash, value: Number(values.cash) } }), ...(values.founder && { founder: { ...a.founder, value: Number(values.founder) } }) });
  const usd = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  const long = (r: ReturnType<typeof runway>) => (r.months === Infinity ? "no end: the last month earned" : r.endsWithin ? `**${r.months} months**` : `${r.months} months`);
  console.log("# Twelve months\n\n**Every number is assumed.** US dollars.\n\n| | Slow | Expected | Fast |\n| --- | --- | --- | --- |");
  const all = Object.values(SCENARIOS).map(own);
  const row = (name: string, f: (a: Assumptions) => string) => console.log(`| ${name} | ${all.map(f).join(" | ")} |`);
  const total = (k: "services" | "recurring" | "training") => (a: Assumptions) => usd(forecast(a).reduce((n, m) => n + m[k], 0));
  row("Shops at the end", (a) => forecast(a).at(-1)!.shops.toFixed(1));
  row("Services, the year", total("services")); row("Recurring, the year", total("recurring")); row("Training, the year", total("training"));
  row("One shop leaves a month", (a) => perShop(a).toFixed(2));
  row("Fixed costs a month", (a) => usd(fixedOf(a))); row("**Break-even, in shops**", (a) => String(breakEven(a)));
  row("Break-even if the founder isn't paid", (a) => String(breakEven({ ...a, founder: { ...a.founder, value: 0 } })));
  row("Lowest cash in the year", (a) => usd(Math.min(...forecast(a).map((m) => m.cash)))); row("**Runway**", (a) => long(runway(a)));
  row("Shops we had no accountant for", (a) => usd(forecast(a).reduce((n, m) => n + m.turnedAway, 0)));
  console.log("\n## Cash at the end of each month\n\n| Month | Slow | Expected | Fast |\n| --- | --- | --- | --- |");
  all[0]!.newShops.value.forEach((_, i) => row(String(i + 1), (a) => usd(forecast(a)[i]!.cash)));
  const e = own(expected);
  const put = (o: Partial<Record<keyof Assumptions, number>>): Assumptions => ({ ...e, ...Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { ...e[k as keyof Assumptions], value }])) });
  const cases: [string, Assumptions][] = [
    ["As expected", e], ["**Checking takes 3 hours, not one**", put({ directCost: job.total + 2 * hourly, reviewHours: 3, catchUpCost: job.total - job.review + 3.5 * hourly, catchUpHours: 3.5 })],
    ["Shops pay $100", put({ price: 100 })], ["Half as many shops come", { ...e, newShops: { ...e.newShops, value: e.newShops.value.map((n) => n / 2) } }],
    ["The first shop comes three months later", { ...e, newShops: { ...e.newShops, value: [0, 0, 0, ...e.newShops.value.slice(0, -3)] } }], ["The founder works full time, for $3,200", put({ founder: 3200 })],
  ];
  console.log("\n## If one thing is wrong, in the expected case\n\n| | One shop leaves | Break-even | Shops at the end | Lowest cash | Runway |\n| --- | --- | --- | --- | --- | --- |");
  for (const [name, a] of cases) console.log(`| ${name} | ${perShop(a).toFixed(2)} | ${breakEven(a) === Infinity ? "never" : breakEven(a)} | ${forecast(a).at(-1)!.shops.toFixed(1)} | ${usd(Math.min(...forecast(a).map((m) => m.cash)))} | ${long(runway(a))} |`);
  console.log("\n## What it rests on, in the expected case\n\n| | Value | Known by | Why |\n| --- | --- | --- | --- |");
  for (const [name, x] of Object.entries(own(expected))) console.log(`| ${name} | ${[x.value].flat().join(" ")} | ${x.label} | ${x.why} |`);
  // One example, to see how it works. The shares and prices are made up, and no offer to anybody.
  const rounds: Round[] = [{ name: "round 1", preMoney: 2_000_000, amount: 500_000, pool: 0.1 }, { name: "round 2", preMoney: 8_000_000, amount: 2_000_000, pool: 0.1 }, { name: "round 3", preMoney: 30_000_000, amount: 7_500_000, pool: 0.1 }];
  const caps = rounds.reduce<Cap[]>((c, r) => [...c, raise(c.at(-1)!, r)], [{ founder: 0.8, expert: 0.2 }]);
  console.log(`\n## Who owns what, if we raised\n\n**Made-up shares and prices.**\n\n| | Before | ${rounds.map((r) => `${r.name}: ${usd(r.amount)} into ${usd(r.preMoney)}`).join(" | ")} |\n| --- |${" --- |".repeat(4)}`);
  for (const who of Object.keys(caps.at(-1)!)) console.log(`| ${who} | ${caps.map((c) => (c[who] === undefined ? "" : `${(c[who] * 100).toFixed(1)}%`)).join(" | ")} |`);
}
