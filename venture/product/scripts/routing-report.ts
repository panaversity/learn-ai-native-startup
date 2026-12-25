// Why: prints what each activity cost with each model. Run: npm run routing             the last whole week
//   npm run routing -- --week 2026-12-14 --weeks 4      from the week that holds this day, for four weeks
//   npm run routing -- --made-up                        only shops that don't count, and it says so
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { inTable, routing } from "../src/platform/routing-report.ts";
import { weekOf } from "../src/weekly-report.ts";

const WEEK = 7 * 86_400_000;
const { values } = parseArgs({ options: { week: { type: "string" }, weeks: { type: "string", default: "1" }, "made-up": { type: "boolean", default: false } } });
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
const day = values.week ? new Date(`${values.week}T00:00:00Z`) : new Date(Date.now() - WEEK);
const weeks = Number(values.weeks);
if (Number.isNaN(day.getTime()) || !(weeks >= 1)) throw new Error("Give --week as 2026-12-14, and --weeks as a number");
const from = weekOf(day);
const until = new Date(from.getTime() + weeks * WEEK);
const date = (d: Date) => d.toISOString().slice(0, 10);
if (values["made-up"]) console.log("> **These shops don't count: they are made up, our own or a friend's. Nothing here is evidence.**\n");
const lines = await routing(database(process.env.DATABASE_URL), from, until, !values["made-up"]);
console.log(inTable(lines, `Routing report: ${date(from)} to ${date(new Date(until.getTime() - 86_400_000))} (UTC)`));
