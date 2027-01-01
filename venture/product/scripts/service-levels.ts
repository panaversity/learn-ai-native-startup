// Why: did we keep what we promise? Run: npm run service-levels          the last 28 days, shops that count
//   npm run service-levels -- --made-up                                  the others, and it says so
// DATABASE_URL is the Worker's own login. It reads one shop at a time and changes nothing.
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { countShop, inWords, type Tally } from "../src/service-levels.ts";

const { values } = parseArgs({ options: { "made-up": { type: "boolean", default: false }, days: { type: "string", default: "28" } } });
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
const db = database(process.env.DATABASE_URL);
const tallies: Tally[] = [];
for (const { company_id: id } of await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids"))) {
  const t = await db.tx(id, (q) => countShop(q, Number(values.days)));
  if (t.counted !== values["made-up"]) tallies.push(t);
}
if (values["made-up"]) console.log("> **These shops are made up or our own. Nothing here is evidence.**\n");
console.log(inWords(tallies, Number(values.days)));
