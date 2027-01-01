// Why: which number, if it is wrong, changes the answer. Run: npm run sensitivity [-- --price 150]
// The month it starts from is the cost model of step 13, where every input says if it is guessed.
import { parseArgs } from "node:util";
import { baseCase, contribution, costOfJob, type Job, type PRICES } from "../../toolkit/cost-model/model.ts";
import { OLD_PRICE_USD } from "./contribution.ts";

/** Each case changes one thing in the month. `context` is everything a model reads in one call. */
export const CASES: [string, (j: Job) => void][] = [
  ["The month as we guess it", () => {}],
  ["Reviewer costs half as much an hour", (j) => { j.reviewerPerHour.value /= 2; }],
  ["Reviewer costs twice as much an hour", (j) => { j.reviewerPerHour.value *= 2; }],
  ["Checking takes 30 minutes", (j) => { j.reviewMinutes.value = 30; }],
  ["Checking takes 3 hours", (j) => { j.reviewMinutes.value = 180; }],
  ["Every call on the small model", onModel("claude-haiku-5-5")],
  ["Every call on the larger model", onModel("claude-sonnet-5-6")],
  ["Four times the context in every call", (j) => j.work.forEach((w) => { w.tokensIn.value *= 4; })],
  ["Runtime costs five times as much", (j) => { j.runtime.value *= 5; }],
];
function onModel(model: keyof typeof PRICES) { return (j: Job) => j.work.forEach((w) => { w.model = model; }); }

export const outcomes = (price: number, base = baseCase) => CASES.map(([name, change]) => {
  const job = structuredClone(base);
  change(job);
  const cost = costOfJob(job);
  return { name, cost: cost.total, contribution: contribution(job, price), margin: contribution(job, price) / price };
});
/** The lowest price that still leaves this share of it. */
export const floor = (cost: number, margin: number) => cost / (1 - margin);

/** Months of a shop's contribution until it has paid back what it cost to win. */
export const payback = (cac: number, perMonth: number) => (perMonth > 0 ? cac / perMonth : Infinity);
/** What a shop leaves over its life, if this share of shops goes each month. */
export const ltv = (perMonth: number, lostPerMonth: number) => perMonth / lostPerMonth;

if (process.argv[1]?.endsWith("sensitivity.ts")) {
  const { values } = parseArgs({ options: { price: { type: "string", default: String(OLD_PRICE_USD) } } });
  const price = Number(values.price);
  if (!(price > 0)) throw new Error("Give --price as 150");
  const cost = costOfJob(baseCase).total;
  console.log(`# If one number is wrong, at $${price} a month\n\nEvery input is guessed: ../toolkit/cost-model/model.ts.\n\n| Case | Cost | Contribution I | Of the price |\n| --- | --- | --- | --- |`);
  for (const o of outcomes(price)) console.log(`| ${o.name} | ${o.cost.toFixed(2)} | ${o.contribution.toFixed(2)} | ${(o.margin * 100).toFixed(0)}% |`);
  console.log(`\nLowest price that leaves 50%: $${floor(cost, 0.5).toFixed(2)}. That leaves 70%: $${floor(cost, 0.7).toFixed(2)}.`);
}
