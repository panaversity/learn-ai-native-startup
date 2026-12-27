// Run the prop: npx tsx src/prop.ts
// Or with fixed answers (for a quick demo): npx tsx src/prop.ts --answers=5100,6100,ASK_BOOKKEEPER
// Synthetic data only, from data/sample-month.json.

import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { CloseSession, type Txn } from "./close.js";

const sample = JSON.parse(readFileSync(new URL("../data/sample-month.json", import.meta.url), "utf8")) as {
  shop: string;
  month: string;
  transactions: Txn[];
};

const options = ["5100", "6100", "6200", "6300", "ASK_BOOKKEEPER"];
const fixed = process.argv.find((a) => a.startsWith("--answers="))?.slice("--answers=".length).split(",");

const session = new CloseSession(sample.transactions, options);

console.log(`\n${sample.shop} - ${sample.month}`);
console.log(`You've just got this on your phone. ${session.questions().length} things need you.\n`);

const rl = fixed ? null : createInterface({ input: process.stdin, output: process.stdout });

let index = 0;
for (const question of session.questions()) {
  console.log(`Question ${index + 1}: ${question.text}`);
  console.log(`Options: ${question.options.join(", ")}`);
  const given = fixed ? fixed[index] : await rl!.question("Your answer: ");
  index += 1;
  try {
    session.answer(question.txnId, (given ?? "").trim());
    console.log("Recorded.\n");
  } catch (error) {
    console.log(`${(error as Error).message}. Try again.\n`);
    index -= 1;
  }
}
rl?.close();

const summary = session.summary();
console.log("--- The month's close ---");
console.log(`Transactions: ${summary.total}`);
console.log(`Categorized: ${summary.categorized}`);
console.log(`Open items: ${summary.openItems.length === 0 ? "none" : ""}`);
for (const item of summary.openItems) console.log(`  - ${item.txnId}: ${item.reason}`);
console.log(summary.closed ? "Round complete." : "Not closed yet: some questions are unanswered.");
console.log(summary.openItems.length === 0 ? "Ready for your review and signature." : `${summary.openItems.length} line(s) wait for the next round or the bookkeeper.`);
