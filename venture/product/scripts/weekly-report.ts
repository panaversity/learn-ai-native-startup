// Why: prints the week's numbers. Run: npm run report            the last whole week, for shops that count
//   npm run report -- --week 2026-12-14                          the week that holds this day
//   npm run report -- --made-up                                  only shops that don't count, and it says so
// DATABASE_URL is the same login the Worker has. It reads one shop at a time, and changes nothing.
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { inWords, readShops, report, weekOf } from "../src/weekly-report.ts";

const WEEK = 7 * 86_400_000;
const { values } = parseArgs({ options: { week: { type: "string" }, "made-up": { type: "boolean", default: false } } });
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL");
const day = values.week ? new Date(`${values.week}T00:00:00Z`) : new Date(Date.now() - WEEK);
if (Number.isNaN(day.getTime())) throw new Error("Give --week as 2026-12-14");

const from = weekOf(day);
const until = new Date(from.getTime() + WEEK);
if (until.getTime() > Date.now()) console.error("This week isn't over, so its numbers will still change.");
const shops = await readShops(database(url), until);
const madeUp = values["made-up"];
const shown = shops.filter((s) => s.counted !== madeUp);
if (madeUp) console.log("> **These shops don't count: they are made up, our own or a friend's. Nothing here is evidence.**\n");
console.log(inWords(report(shown, from), madeUp ? null : shops.length - shown.length, madeUp ? "Report on shops that don't count" : "Weekly report"));
