// Why: the outreach routine. It never sends. Run: npm run outreach -- due        who is due today, by ID
//   npm run outreach -- draft      writes today's batch to read, in .outreach/, which Git ignores
//   npm run outreach -- approve    you read it, and type the first six signs of its fingerprint
//   npm run outreach -- funnel     how far people came, and what one customer cost
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { batchText, type Costs, due, funnel, inWords, readTracker } from "../outreach/outreach.ts";

const read = (name: string) => readFileSync(new URL(`../outreach/${name}`, import.meta.url), "utf8");
const folder = new URL("../.outreach/", import.meta.url);
const day = new Date().toISOString().slice(0, 10);
const people = readTracker(read("tracker.csv"));
const now = due(people, day);
const draftFile = new URL(`${day}.md`, folder);
const print = (text: string) => createHash("sha256").update(text).digest("hex");

switch (process.argv[2]) {
  case "due":
    console.log(now.length ? `Due on ${day}: ${now.map((p) => `${p.id} (message ${p.messages + 1})`).join(", ")}\nNothing was sent. Next: npm run outreach -- draft` : `Nobody is due on ${day}.`);
    break;
  case "draft": {
    if (!now.length) { console.log(`Nobody is due on ${day}.`); break; }
    mkdirSync(folder, { recursive: true });
    const text = batchText(day, now, read("templates.md"));
    writeFileSync(draftFile, text);
    console.log(`${now.length} drafts in .outreach/${day}.md, fingerprint ${print(text).slice(0, 6)}. Read them all, then: npm run outreach -- approve`);
    break;
  }
  case "approve": {
    if (!existsSync(draftFile)) throw new Error("There is no draft of today");
    if (!process.stdin.isTTY) throw new Error("Only a person at a keyboard can approve");
    const text = readFileSync(draftFile, "utf8");
    if (text !== batchText(day, now, read("templates.md"))) throw new Error("The tracker or the texts changed since the draft. Draft again");
    console.log(text);
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await ask.question(`\nType ${print(text).slice(0, 6)} if you read all ${now.length} and want to send them yourself: `);
    ask.close();
    if (typed.trim() !== print(text).slice(0, 6)) throw new Error("Not approved");
    writeFileSync(new URL("../outreach/approved.log", import.meta.url), `${day},${now.map((p) => p.id).join(" ")},${print(text)}\n`, { flag: "a" });
    console.log("Approved. Send each one yourself, then write the day, the count and the minutes into outreach/tracker.csv.");
    break;
  }
  case "funnel": {
    const costs = JSON.parse(read("costs.json")) as Costs;
    console.log(inWords(funnel(people, costs), costs.currency));
    break;
  }
  default: throw new Error("Say due, draft, approve or funnel");
}
