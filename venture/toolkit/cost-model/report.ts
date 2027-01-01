// Why: prints the figures that first-price.md quotes, in Pakistani rupees.
// Run: node report.ts [price] [review minutes]
import { PKR_PER_USD, contribution, costOfJob, modelCostOf, pakistanCase, sensitivity } from "./model.ts";

const pkr = (usd: number) => Math.round(usd * PKR_PER_USD);
const price = Number(process.argv[2] ?? 6000) / PKR_PER_USD;
const job = structuredClone(pakistanCase);
if (process.argv[3]) job.reviewMinutes.value = Number(process.argv[3]);

for (const w of job.work) console.log(w.name.padEnd(20), pkr(modelCostOf(w)));
const c = costOfJob(job);
console.log(`model ${pkr(c.model)} | runtime ${pkr(c.runtime)} | review ${pkr(c.review)} | total ${pkr(c.total)}`);
console.log(`price ${pkr(price)} | contribution ${pkr(contribution(job, price))}`);
console.table(sensitivity(job, price).map((r) => ({ input: r.input, half: pkr(r.atHalf), double: pkr(r.atDouble) })));
