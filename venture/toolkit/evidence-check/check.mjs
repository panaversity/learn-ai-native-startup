// Evidence check for Ledger Desk's interviews (steps 12 and 15).
//   node check.mjs <evidence-folder>      (default: ../../evidence)
// 1. Flags anything in interview files or the tracker that looks like a personal detail.
// 2. Checks every tracker row has an INT file and every INT file has a tracker row.
// 3. Tallies the stop line from the fields in each INT file. It counts; it never fills in.
// Exit code 1 if a personal detail or a mismatch is found.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PII_PATTERNS = [
  { name: "Pakistani mobile number", re: /(?:\+92|0092|\b0)3\d{2}[\s-]?\d{7}\b/ },
  { name: "phone-like number", re: /\b\d{4}[\s-]\d{3}[\s-]\d{4}\b/ },
  { name: "CNIC number", re: /\b\d{5}-?\d{7}-?\d\b/ },
  { name: "email address", re: /[\w.+-]+@[\w-]+\.[\w.]+/ },
  { name: "street address", re: /\b(?:house|plot|shop)\s*(?:no\.?|#)\s*\d+/i },
];

export function findPersonalDetails(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    for (const p of PII_PATTERNS) if (p.re.test(line)) hits.push({ line: i + 1, kind: p.name, text: line.trim().slice(0, 80) });
  });
  return hits;
}

export function readFields(markdown) {
  const fields = {};
  for (const line of markdown.split("\n")) {
    const m = line.match(/^\|\s*([a-z0-9_]+)\s*\|\s*(.*?)\s*\|\s*$/);
    if (m && m[1] !== "field") fields[m[1]] = m[2];
  }
  return fields;
}

export function parseTracker(csv) {
  const [header, ...rows] = csv.trim().split("\n");
  const cols = header.split(",");
  return rows.filter((r) => r.trim()).map((r) => Object.fromEntries(r.split(",").map((v, i) => [cols[i], v.trim()])));
}

const first = (v) => String(v ?? "").trim().toLowerCase().split(/[\s/(]/)[0];

/** The founder's stop line (decision log, step 1), counted over independent owners only. */
export function stopLine(interviews) {
  const owners = interviews.filter((f) => first(f.role) === "owner" && first(f.independent) === "yes");
  const count = (key, value) => owners.filter((f) => first(f[key]) === value).length;
  const send = count("after_pitch_would_send_entries", "yes");
  const pay = count("after_pitch_would_pay_500_after_free_month", "yes");
  const pain = count("a1_pain_last_3_months", "yes");
  const wa = count("a2_whatsapp_business_today", "yes");
  const enough = owners.length >= 5;
  let verdict;
  if (!enough) verdict = `NOT DECIDED: ${owners.length} of 5 independent owners interviewed`;
  else if (send * 5 < owners.length * 3 || pay === 0)
    verdict = `STOP LINE CROSSED: switch to dress sellers or rethink (send ${send}/${owners.length}, pay ${pay})`;
  else verdict = `STOP LINE NOT CROSSED (send ${send}/${owners.length}, pay ${pay}); stated, not shown: step 13 seeks a letter of intent or payment`;
  return { independentOwners: owners.length, pain, whatsappToday: wa, wouldSend: send, wouldPay: pay, verdict };
}

export function checkEvidence(dir) {
  const problems = [];
  const interviewsDir = path.join(dir, "interviews");
  const files = existsSync(interviewsDir) ? readdirSync(interviewsDir).filter((f) => /^INT-\d+\.md$/.test(f)).sort() : [];
  const interviews = [];
  for (const f of files) {
    const text = readFileSync(path.join(interviewsDir, f), "utf8");
    for (const h of findPersonalDetails(text)) problems.push(`${f}:${h.line} looks like a ${h.kind}: "${h.text}"`);
    const fields = readFields(text);
    if (fields.interview_id !== f.replace(".md", "")) problems.push(`${f}: interview_id is "${fields.interview_id}", expected ${f.replace(".md", "")}`);
    interviews.push(fields);
  }
  const trackerPath = path.join(dir, "discovery-tracker.csv");
  const trackerText = existsSync(trackerPath) ? readFileSync(trackerPath, "utf8") : "";
  for (const h of findPersonalDetails(trackerText)) problems.push(`discovery-tracker.csv:${h.line} looks like a ${h.kind}`);
  const tracker = trackerText ? parseTracker(trackerText) : [];
  const done = new Set(tracker.filter((r) => r.status === "done").map((r) => r.interview_id));
  const ids = new Set(files.map((f) => f.replace(".md", "")));
  for (const id of done) if (!ids.has(id)) problems.push(`tracker says ${id} is done, but there is no ${id}.md`);
  for (const id of ids) if (!done.has(id)) problems.push(`${id}.md exists, but the tracker has no "done" row for it`);
  return { problems, interviews: interviews.length, trackerRows: tracker.length, stopLine: stopLine(interviews) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] ?? "../../evidence");
  const r = checkEvidence(dir);
  console.log(`Interviews: ${r.interviews}   Tracker rows: ${r.trackerRows}`);
  const s = r.stopLine;
  console.log(`Independent owners: ${s.independentOwners}   pain in last 3 months: ${s.pain}   WhatsApp business today: ${s.whatsappToday}`);
  console.log(`Would send entries (stated): ${s.wouldSend}   Would pay Rs 500 after a free month (stated): ${s.wouldPay}`);
  console.log(s.verdict);
  if (r.problems.length) {
    console.log(`\n${r.problems.length} problem(s):`);
    for (const p of r.problems) console.log(`  - ${p}`);
    process.exitCode = 1;
  } else console.log("\nNo personal details found; tracker and files match.");
}
