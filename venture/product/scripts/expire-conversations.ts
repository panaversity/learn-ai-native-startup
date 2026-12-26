// Why: chats nobody has used for longer than the founder decided (npm run retention). A person runs it, because
// neither the ops key nor the Worker's login may be enough to delete a conversation.
//   npm run expire:conversations                 lists them, and deletes nothing
//   npm run expire:conversations -- --delete     deletes them
import { database } from "../src/db.ts";
import { oldConversations } from "../src/deletion/old-conversations.ts";
import { erase, NotNow } from "../src/deletion/records.ts";
import { remote } from "./erase.ts";

const { OWNER_URL, OPS_SECRET = "", BASE_URL = "http://localhost:8787" } = process.env;
if (!OWNER_URL || OPS_SECRET.length < 32) throw new Error("Set OWNER_URL (the tables' owner) and OPS_SECRET");
const db = database(OWNER_URL);
const really = process.argv.includes("--delete");
let [found, done, waits] = [0, 0, 0];
for (const { company_id: companyId } of await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids"))) {
  for (const id of await oldConversations(db, companyId)) {
    found += 1;
    if (!really) { console.log(`${companyId} ${id}`); continue; }
    try {
      const e = await erase(db, remote(BASE_URL, OPS_SECRET), companyId, id, "us");
      console.log(`${companyId} ${id}: ${e.done ? "deleted" : "NOT DONE, run it again"}, erasure ${e.erasureId}`);
      if (e.done) done += 1;
    } catch (error) {
      if (!(error instanceof NotNow)) throw error;
      waits += 1;
      console.log(`${companyId} ${id}: left, ${error.message}`);
    }
  }
}
console.log(really ? `${done} of ${found} deleted, ${waits} left because something in them still waits` : `${found} are old enough. Add --delete to delete them`);
if (really && done + waits < found) process.exitCode = 1;
