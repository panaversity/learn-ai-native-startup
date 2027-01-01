// Why: prints a month's contribution. Run: npm run contribution -- --month 2026-11 [--made-up]
// Against the bills, totals only: … --billed-model 3.10 --billed-runtime 9 --billed-filter 14 --billed-platform 25
// DATABASE_URL is the same login the Worker has. It reads one shop at a time, and prints no shop's ID.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { inWords, monthOf, readMonths, reconcile, statement, type Bills } from "../reports/contribution.ts";

const text = { type: "string" } as const;
const { values: v } = parseArgs({ options: { month: text, "made-up": { type: "boolean", default: false }, "billed-model": text, "billed-runtime": text, "billed-filter": text, "billed-platform": text } });
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
const now = new Date();
const month = v.month ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
if (monthOf(month)[1] > now) console.error("This month isn't over, so its numbers will still change.");

const rates = JSON.parse(readFileSync("reports/rates.json", "utf8"));
const all = await readMonths(database(process.env.DATABASE_URL), month);
const shown = all.filter((s) => s.counted !== v["made-up"]);
if (v["made-up"]) console.log("> **These shops don't count: they are made up, our own or a friend's. Nothing here is evidence.**\n");
const s = statement(month, shown, rates);
console.log(inWords(s, rates));
if (all.length > shown.length) console.log(`\nLeft out: ${all.length - shown.length} shops ${v["made-up"] ? "that count" : "that are made up, our own or a friend's. The bills hold their share too"}.`);

const typed: Bills = {};
for (const [flag, line] of [["billed-model", "model"], ["billed-runtime", "runtime"], ["billed-filter", "privacyFilter"], ["billed-platform", "platform"]] as const) {
  if (v[flag] === undefined) continue;
  typed[line] = Number(v[flag]);
  if (!(typed[line]! >= 0)) throw new Error(`Give --${flag} as a number of dollars`);
}
if (Object.keys(typed).length) {
  console.log("\n## Against the bills\n\n| Line | Ours | Billed | Apart by | |\n| --- | --- | --- | --- | --- |");
  for (const d of reconcile(s, typed)) console.log(`| ${d.line} | ${d.ours.toFixed(2)} | ${d.billed.toFixed(2)} | ${(d.share * 100).toFixed(1)}% | ${d.explain ? "**explain it**" : ""} |`);
  console.log("\nLook first at: shops left out above, calls without a price, measured runs and tests (they have no usage row), retries, taxes, and a bill whose month begins on another day.");
}
