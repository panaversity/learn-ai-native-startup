// Run the model for one Ledger Desk customer for one month and print the
// contribution and the sensitivity table. Usage: npx tsx src/run.ts

import { contribution, costOfJob, scenarios } from "./model.js";
import { ledgerDeskJob, pricePerResultMicroUsd } from "./job.js";

const usd = (micro: number) => `$${(micro / 1e6).toFixed(4)}`;

const cost = costOfJob(ledgerDeskJob);
console.log("Cost of one month, one shop:");
console.log(`  model calls   ${usd(cost.modelMicroUsd)}`);
console.log(`  runtime       ${usd(cost.runtimeMicroUsd)}`);
console.log(`  review        ${usd(cost.reviewMicroUsd)}  (${Math.round((cost.reviewMicroUsd / cost.totalMicroUsd) * 100)}% of the total)`);
console.log(`  total         ${usd(cost.totalMicroUsd)}`);

const result = contribution(pricePerResultMicroUsd, ledgerDeskJob);
console.log(`\nAt a price of ${usd(result.revenueMicroUsd)} per closed month (PKR 2,500 at 280 PKR/USD, a hypothesis):`);
console.log(`  Contribution I for one customer, one month: ${usd(result.contributionMicroUsd)}`);

console.log("\nSensitivity (each assumption by half and by double):");
console.log("| Assumption | Factor | Cost | Contribution |");
console.log("| --- | ---: | ---: | ---: |");
for (const row of scenarios(ledgerDeskJob, pricePerResultMicroUsd)) {
  console.log(`| ${row.name} | x${row.factor} | ${usd(row.totalMicroUsd)} | ${usd(row.contributionMicroUsd)} |`);
}
