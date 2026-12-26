// Why: prints the figures that first-price.md quotes. Run: node report.ts [price]
import { baseCase, contribution, costOfJob, modelCostOf, sensitivity } from "./model.ts";

const price = Number(process.argv[2] ?? 200);
const usd = (n: number) => n.toFixed(2);
for (const w of baseCase.work) console.log(w.name.padEnd(20), usd(modelCostOf(w)));
const c = costOfJob(baseCase);
console.log(`model ${usd(c.model)} | runtime ${usd(c.runtime)} | review ${usd(c.review)} | total ${usd(c.total)}`);
console.log(`price ${usd(price)} | contribution ${usd(contribution(baseCase, price))}`);
console.table(sensitivity(baseCase, price).map((r) => ({ input: r.input, half: usd(r.atHalf), double: usd(r.atDouble) })));
