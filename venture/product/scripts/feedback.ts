// Why: prints a week's feedback for the founder to read, grouped, with each item's job ID and nothing about who said it.
//   npm run feedback                          the last whole week
//   npm run feedback -- --week 2026-12-14     the week that holds this day
// Read it in the terminal. The words are the customers' own, so they never go into Git: write your own summary.
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { weekOf } from "../src/weekly-report.ts";

const WEEK = 7 * 86_400_000;
const { values } = parseArgs({ options: { week: { type: "string" } } });
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
const day = values.week ? new Date(`${values.week}T00:00:00Z`) : new Date(Date.now() - WEEK);
if (Number.isNaN(day.getTime())) throw new Error("Give --week as 2026-12-14");
const from = weekOf(day);
const db = database(process.env.DATABASE_URL);

const shops = await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY company_id"));
let count = 0;
console.log(`Feedback, week of ${from.toISOString().slice(0, 10)}. Don't copy it into Git.`);
for (const { company_id: id } of shops) {
  const items = await db.tx(id, (q) => q<{ kind: string; role: string; correlation_id: string | null; body: string; counted: boolean }>(
    "SELECT kind, role, correlation_id, body, counted FROM feedback JOIN companies USING (company_id) WHERE at >= $1 AND at < $2 ORDER BY kind, at", [from, new Date(from.getTime() + WEEK)]));
  if (items.length) console.log(`\nShop ${id}${items[0]!.counted ? "" : " (not counted: made up, ours or a friend's)"}`);
  for (const i of items) console.log(`  ${i.kind}, ${i.role}, job ${i.correlation_id ?? "none"}: ${JSON.stringify(i.body)}`);
  count += items.length;
}
console.log(count ? `\n${count} items` : "\nNothing this week. Silence isn't praise: ask them.");
