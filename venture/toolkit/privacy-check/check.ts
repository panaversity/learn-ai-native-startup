// Why: lists what looks personal in the lines you are about to commit. Run from anywhere in the repo:
//   node venture/toolkit/privacy-check/check.ts              what is staged
//   node venture/toolkit/privacy-check/check.ts --since main everything since a branch or commit
// It finds emails, phone numbers and accounts. It can't find names, unless PRIVACY_FILTER_URL points at the filter.
// It is a second look, and never replaces reading the diff.
import { execFileSync } from "node:child_process";
import { combine, type Span } from "../../product/src/privacy/rules.ts";

const LABELS = ["private_person", "private_address", "private_email", "private_phone", "account_number", "secret"] as const;
// Kept for examples, or ours: https://www.rfc-editor.org/rfc/rfc2606
const MADE_UP = /[@.](example\.(com|org|net)|[\w.-]*\.(example|test|invalid))$|@anthropic\.com$|^git@/i;
const SKIP = /package-lock\.json$|\.(png|jpg|svg|pdf)$|^venture\/product\/(evals|test)\//; // those hold invented people on purpose. Read them yourself

const since = process.argv.indexOf("--since");
const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1e9 });
const root = git("rev-parse", "--show-toplevel").trim();
const diff = git("-C", root, "diff", "-U0", "--no-color", "--diff-filter=ACMR", ...(since > 0 ? [process.argv[since + 1]!] : ["--cached"]));

async function model(text: string): Promise<Span[]> {
  if (!process.env.PRIVACY_FILTER_URL) return [];
  const r = await fetch(`${process.env.PRIVACY_FILTER_URL}/spans`, { method: "POST", body: JSON.stringify({ text, threshold: 0.5 }) });
  if (!r.ok) throw new Error(`The filter answered ${r.status}`);
  return ((await r.json()) as { spans: Span[] }).spans;
}

let [file, line, looked, found] = ["", 0, 0, 0];
for (const l of diff.split("\n")) {
  if (l.startsWith("+++ ")) file = l.slice(6);
  else if (l.startsWith("@@")) line = Number(/\+(\d+)/.exec(l)![1]) - 1;
  else if (l.startsWith("+")) {
    line += 1;
    if (SKIP.test(file)) continue;
    looked += 1;
    const text = l.slice(1);
    for (const s of combine(text, await model(text), LABELS)) {
      const what = text.slice(s.start, s.end);
      if (MADE_UP.test(what)) continue;
      found += 1;
      console.log(`${file}:${line}  ${s.label}  ${what}`);
    }
  }
}
console.log(`${looked} new lines, ${found} to look at.${process.env.PRIVACY_FILTER_URL ? "" : " Names weren't looked for."} Read the diff yourself as well.`);
process.exitCode = found ? 1 : 0;
