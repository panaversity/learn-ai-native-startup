// Why: what delete-conversation.ts and delete-company.ts share: who asks, a last question, and the record.
import { createHmac } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { database } from "../src/db.ts";
import { type AskedBy, erase, NotNow, type Remote } from "../src/deletion/records.ts";

/** Asks the Worker for its part, signed like the emergency stop. */
export const remote = (base: string, secret: string): Remote => async (order) => {
  const [body, at] = [JSON.stringify(order), Date.now()];
  const signature = `t=${at},v1=${createHmac("sha256", secret).update(`ops:${at}.${body}`).digest("hex")}`;
  const r = await fetch(`${base}/ops/erase`, { method: "POST", headers: { "x-closebook-signature": signature }, body });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`The Worker answered ${r.status}`);
  return (await r.json()) as Awaited<ReturnType<Remote>>;
};

export async function run(what: "conversation" | "company"): Promise<void> {
  const { values: v } = parseArgs({ options: { company: { type: "string" }, conversation: { type: "string" }, "asked-by": { type: "string" }, "handed-over": { type: "boolean", default: false }, yes: { type: "boolean", default: false } } });
  const { OWNER_URL, OPS_SECRET = "", BASE_URL = "http://localhost:8787" } = process.env;
  if (!v.company || (what === "conversation" && !v.conversation)) throw new Error(`Say --company <ID>${what === "conversation" ? " and --conversation <ID>" : ""}`);
  if (!["owner", "member", "us"].includes(v["asked-by"] ?? "")) throw new Error("Say --asked-by owner, member or us. Never a name");
  if (!OWNER_URL || OPS_SECRET.length < 32) throw new Error("Set OWNER_URL (the tables' owner) and OPS_SECRET");
  if (what === "company" && !v["handed-over"]) throw new Error("This deletes the shop's books. Give the shop its copy first (npm run export:company), and then add --handed-over");
  if (!v.yes) {
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await ask.question(`This can't be undone. On ${BASE_URL}, delete ${what === "company" ? "ALL data" : `conversation ${v.conversation}`} of ${v.company}. Type the company's ID to go on: `);
    ask.close();
    if (typed.trim() !== v.company) throw new Error("Nothing was deleted");
  }
  try {
    const e = await erase(database(OWNER_URL), remote(BASE_URL, OPS_SECRET), v.company, what === "company" ? null : v.conversation!, v["asked-by"] as AskedBy);
    console.log(`\nErasure ${e.erasureId}, ${new Date().toISOString()}\n\n| Store | Found | Left |\n| --- | --- | --- |`);
    for (const l of e.result) console.log(`| ${l.store} | ${l.found} | ${l.left} |`);
    console.log(`\nKept:\n${e.kept.map((k) => `- ${k}`).join("\n")}\n\nWhat no script can delete: docs/deletion.md. Keep this page outside the database: a restored backup doesn't know of it.`);
    if (!e.done) { console.error("\nNOT DONE: something is left. Run it again."); process.exitCode = 1; }
  } catch (error) {
    if (!(error instanceof NotNow)) throw error;
    console.error(`Nothing was deleted. ${error.message}.`);
    process.exitCode = 1;
  }
}
