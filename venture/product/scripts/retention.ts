// Why: how long we keep each kind of data is the founder's decision. This shows it, or writes it down.
//   npm run retention                                       shows it
//   npm run retention -- --class feedback --days 365        decides it. "--days never" stops deleting
// OWNER_URL is the tables' owner: the Worker can't change this.
import { parseArgs } from "node:util";
import { EVERYONE, noteAccess, US } from "../src/access-log.ts";
import { database } from "../src/db.ts";

const { values: v } = parseArgs({ options: { class: { type: "string" }, days: { type: "string" } } });
if (!process.env.OWNER_URL) throw new Error("Set OWNER_URL to the tables' owner");
await database(process.env.OWNER_URL).tx(EVERYONE, async (q) => {
  if (v.class) {
    const days = v.days === "never" ? null : Number(v.days);
    if (days !== null && (!Number.isInteger(days) || days < 30)) throw new Error("Say --days with 30 or more, or never");
    const done = await q("UPDATE retention SET keep_days = $2, decided_at = now() WHERE data_class = $1 RETURNING 1", [v.class, days]);
    if (!done.length) throw new Error("There is no such class");
    await noteAccess(q, EVERYONE, US, "retention_set", v.class, days === null ? "never deleted" : `${days} days`);
  }
  for (const r of await q<{ data_class: string; keep_days: number | null }>("SELECT data_class, keep_days FROM retention ORDER BY 1")) console.log(`${r.data_class}: ${r.keep_days === null ? "not decided, so nothing is deleted" : `${r.keep_days} days`}`);
});
