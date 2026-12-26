// Why: checks what we want to publish, and lets a person approve the exact text. It publishes nothing.
//   npm run content -- check          every piece: has each claim its proof?
//   npm run content -- approve C01    you read it, and type the first six signs of its fingerprint
//   npm run pipeline                  the weekly report. The schedule runs it on Mondays
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { isApproved, readPiece, wrongWith } from "../outreach/content.ts";
import { type Costs, readTracker } from "../outreach/outreach.ts";
import { type Channels, report } from "../outreach/pipeline.ts";

const at = (name: string) => new URL(`../outreach/${name}`, import.meta.url);
const read = (name: string) => readFileSync(at(name), "utf8");
const print = (text: string) => createHash("sha256").update(text).digest("hex");
const log = existsSync(at("content/approved.log")) ? read("content/approved.log") : "";
const exists = (path: string) => existsSync(new URL(`../../${path}`, import.meta.url));
const pieces = readdirSync(at("content/")).filter((f) => f.endsWith(".md")).sort().map((f) => {
  const text = read(`content/${f}`);
  const piece = readPiece(text);
  const problems = wrongWith(piece, exists);
  return { text, piece, problems, state: problems.length ? "stopped" as const : isApproved(log, piece.id, print(text)) ? "approved" as const : "draft" as const };
});

switch (process.argv[2]) {
  case "check":
    for (const p of pieces) console.log(`${p.piece.id}: ${p.state}${p.problems.map((x) => `\n  - ${x}`).join("")}`);
    if (pieces.some((p) => p.problems.length)) process.exitCode = 1;
    break;
  case "approve": {
    const p = pieces.find((x) => x.piece.id === process.argv[3]);
    if (!p) throw new Error("Say which, such as C01");
    if (p.problems.length) throw new Error(p.problems.join("\n"));
    if (!process.stdin.isTTY) throw new Error("Only a person at a keyboard can approve");
    console.log(p.text);
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await ask.question(`\nType ${print(p.text).slice(0, 6)} if you read it, opened each proof and want to publish it yourself: `);
    ask.close();
    if (typed.trim() !== print(p.text).slice(0, 6)) throw new Error("Not approved");
    writeFileSync(at("content/approved.log"), `${new Date().toISOString().slice(0, 10)},${p.piece.id},${print(p.text)}\n`, { flag: "a" });
    console.log("Approved. Publish it yourself. If you change a word, approve again.");
    break;
  }
  case "report":
    console.log(report(new Date().toISOString().slice(0, 10), readTracker(read("tracker.csv")), JSON.parse(read("costs.json")) as Costs, JSON.parse(read("channels.json")) as Channels, pieces.map((p) => ({ id: p.piece.id, segment: p.piece.segment, due: p.piece.due, state: p.state }))));
    break;
  default: throw new Error("Say check, approve or report");
}
