// A second check before a commit, never a replacement for reading the diff (step 31).
// Lists lines in staged files that look like a phone number, a CNIC-shaped ID, an email or a card number.
// Run: node venture/toolkit/privacy-check.mjs   (from the repo root, after staging)
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execSync("git diff --cached --name-only --diff-filter=ACM", { encoding: "utf8" }).split("\n").filter(Boolean)
  .filter((f) => !/\.(png|jpg|jpeg|gif|pdf|lock)$/i.test(f) && !f.includes("node_modules/"));
const checks = [
  ["phone", /(?:\+92|0092|\b0)3\d{2}[\s-]?\d{7}\b/],
  ["CNIC-shaped", /\b\d{5}-\d{7}-\d\b/],
  ["email", /\b[\w.+-]+@[\w-]+\.[\w.]+\b/],
  ["card number", /\b(?:\d[ -]?){15,16}\b/],
];
let found = 0;
for (const f of files) {
  let text; try { text = readFileSync(f, "utf8"); } catch { continue; }
  text.split("\n").forEach((line, i) => {
    for (const [label, re] of checks) if (re.test(line) && !line.includes("noreply@anthropic.com")) { found++; console.log(`${f}:${i + 1}  looks like ${label}`); }
  });
}
console.log(found ? `\n${found} line(s) to read before you commit. The check only flags; you decide.` : "Nothing personal-looking found. Still read the diff.");
