// Why: a shop leaves. Its chats, feedback and access log go now, and its books in 90 days: docs/deletion.md
//   npm run leave:company -- --company <ID> --asked-by owner --handed-over
//   npm run leave:company -- --overdue             lists the shops whose 90 days are over
//   npm run leave:company -- --overdue --delete    deletes what is left of them
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { leave, overdue } from "../src/deletion/leaving.ts";
import { type AskedBy, erase, NotNow } from "../src/deletion/records.ts";
import { remote } from "./erase.ts";

const { values: v } = parseArgs({ options: { company: { type: "string" }, "asked-by": { type: "string" }, "handed-over": { type: "boolean", default: false }, overdue: { type: "boolean", default: false }, delete: { type: "boolean", default: false } } });
const { OWNER_URL, OPS_SECRET = "", BASE_URL = "http://localhost:8787" } = process.env;
if (!OWNER_URL || OPS_SECRET.length < 32) throw new Error("Set OWNER_URL (the tables' owner) and OPS_SECRET");
const [db, worker] = [database(OWNER_URL), remote(BASE_URL, OPS_SECRET)];

try {
  if (v.overdue) {
    const shops = await overdue(db);
    for (const id of shops) {
      if (!v.delete) { console.log(id); continue; }
      const e = await erase(db, worker, id, null, "us");
      console.log(`${id}: ${e.done ? "deleted" : "NOT DONE, run it again"}, erasure ${e.erasureId}`);
      if (!e.done) process.exitCode = 1;
    }
    console.log(`${shops.length} ${shops.length === 1 ? "shop has" : "shops have"} been gone for longer than we keep their books.${v.delete ? "" : " Add --delete to delete them"}`);
  } else {
    if (!v.company) throw new Error("Say --company <ID>");
    if (!["owner", "member", "us"].includes(v["asked-by"] ?? "")) throw new Error("Say --asked-by owner, member or us. Never a name");
    if (!v["handed-over"]) throw new Error("Nobody can open the shop after this. Give it its copy first (npm run export:company), and then add --handed-over");
    const out = await leave(db, worker, v.company, v["asked-by"] as AskedBy);
    console.log(`Chats deleted: ${out.conversations}. Sign-ins, apps, numbers, feedback and the access log are gone. The books, bills and approvals stay, apart, until ${out.booksUntil.toISOString().slice(0, 10)}.`);
    if (out.left.length) { console.error(`NOT DONE, run it again: ${JSON.stringify(out.left)}`); process.exitCode = 1; }
  }
} catch (error) {
  if (!(error instanceof NotNow)) throw error;
  console.error(`Stopped. ${error.message}.`);
  process.exitCode = 1;
}
