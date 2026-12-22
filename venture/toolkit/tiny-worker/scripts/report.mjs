// Turns Promptfoo's results JSON into eval-report.md.
//   node scripts/report.mjs results/visible.json [results/held-out.json] [--out eval-report.md]
// The held-out score is always reported in its own column, never mixed into the main score.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? args[outIdx + 1] : "eval-report.md";
const files = args.filter((a, i) => !a.startsWith("--") && (outIdx < 0 || i !== outIdx + 1));
if (files.length === 0) {
  console.error("usage: node scripts/report.mjs results/visible.json [results/held-out.json] [--out eval-report.md]");
  process.exit(1);
}

const usd = (n) => (n == null ? "unknown" : `$${n.toFixed(5)}`);
const pct = (a, b) => (b === 0 ? "n/a" : `${a}/${b} (${Math.round((100 * a) / b)}%)`);
const clean = (s) => String(s).replace(/\|/g, "/").replace(/\s+/g, " ").slice(0, 220);

function load(file) {
  const d = JSON.parse(readFileSync(file, "utf8"));
  return d.results.results.map((r) => {
    const comps = r.gradingResult?.componentResults ?? [];
    const cat = comps.find((c) => c.assertion?.metric === "category");
    const reason = comps.find((c) => c.assertion?.metric === "reason");
    const meta = r.response?.metadata ?? {};
    return {
      provider: meta.name ?? r.provider?.label ?? r.provider?.id,
      id: r.testCase?.vars?.case_id,
      kind: r.testCase?.vars?.kind,
      line: r.testCase?.vars?.line,
      expected: r.testCase?.vars?.expected,
      output: r.response?.output ?? r.error ?? "(no output)",
      categoryPass: Boolean(cat?.pass),
      categoryWhy: cat?.reason ?? r.error ?? "",
      reasonPass: reason ? Boolean(reason.pass) : null,
      reasonWhy: reason?.reason ?? "",
      tokensIn: r.response?.tokenUsage?.prompt ?? 0,
      tokensOut: r.response?.tokenUsage?.completion ?? 0,
      cost: r.response?.cost ?? 0,
      listCost: meta.listCostUsd ?? null,
      stopped: meta.stoppedBecause ?? "error",
    };
  });
}

function byProvider(rows) {
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.provider)) map.set(r.provider, []);
    map.get(r.provider).push(r);
  }
  return map;
}

const visible = load(files[0]);
// Extra files after the held-out one are reruns of one provider's held-out cases that never got an
// answer (for example refused by a rate limit): their rows replace that provider's rows, nothing else.
let heldOut = files[1] ? load(files[1]) : [];
for (const extra of files.slice(2)) {
  const rows = load(extra);
  const names = new Set(rows.map((r) => r.provider));
  heldOut = heldOut.filter((r) => !names.has(r.provider)).concat(rows);
}
const vis = byProvider(visible);
const ho = byProvider(heldOut);
const lines = [];

lines.push("# Eval report: tiny worker, categorize a bank line", "");
lines.push(`Generated ${new Date().toISOString()} from ${files.join(" and ")}.`, "");
lines.push("The category is checked by code (the exact code, or ASK). Only the reason is graded by a judge model, because code can't tell a sound reason from a weak one.", "");
lines.push("## Summary", "");
lines.push("| Model | Category right (visible) | Reason sound (visible) | Category right (held out) | Tokens in / out (visible) | Cost, visible set | Cost per job | At list price, per job |");
lines.push("|---|---|---|---|---|---|---|---|");
for (const [provider, rs] of vis) {
  const cat = rs.filter((r) => r.categoryPass).length;
  const judged = rs.filter((r) => r.reasonPass !== null);
  const reason = judged.length ? pct(judged.filter((r) => r.reasonPass).length, judged.length) : "not judged";
  const h = ho.get(provider) ?? [];
  const hScore = h.length ? pct(h.filter((r) => r.categoryPass).length, h.length) : "not run yet";
  const tin = rs.reduce((s, r) => s + r.tokensIn, 0);
  const tout = rs.reduce((s, r) => s + r.tokensOut, 0);
  const cost = rs.reduce((s, r) => s + r.cost, 0);
  const lists = rs.map((r) => r.listCost);
  const list = lists.some((x) => x == null) ? null : lists.reduce((s, x) => s + x, 0) / rs.length;
  lines.push(`| ${provider} | ${pct(cat, rs.length)} | ${reason} | ${hScore} | ${tin} / ${tout} | ${usd(cost)} | ${usd(cost / rs.length)} | ${usd(list)} |`);
}
lines.push("");
lines.push("Cost per job = the whole agent loop for one bank line (the tool call and the answer), averaged over the visible cases. A free tier costs $0 now; \"at list price\" is what the same tokens would cost once you pay.", "");

function failures(title, rows) {
  const fails = rows.filter((r) => !r.categoryPass || r.reasonPass === false);
  lines.push(`## ${title}: failures (${fails.length})`, "");
  if (!fails.length) {
    lines.push("None.", "");
    return;
  }
  lines.push("| Model | Case | Kind | Bank line | Expected | Worker's answer | Why it failed |", "|---|---|---|---|---|---|---|");
  for (const r of fails) {
    const why = [!r.categoryPass ? r.categoryWhy : null, r.reasonPass === false ? `reason: ${r.reasonWhy}` : null].filter(Boolean).join("; ");
    lines.push(`| ${r.provider} | ${r.id} | ${r.kind} | ${clean(r.line)} | ${r.expected} | ${clean(r.output)} | ${clean(why)} |`);
  }
  lines.push("");
}
failures("Visible cases", visible);
if (heldOut.length) failures("Held-out cases", heldOut);

lines.push("## Every case: tokens and cost", "", "| Model | Case | Category | Tokens in | Tokens out | Cost | Stopped because |", "|---|---|---|---|---|---|---|");
for (const r of [...visible, ...heldOut]) {
  lines.push(`| ${r.provider} | ${r.id} | ${r.categoryPass ? "right" : "WRONG"} | ${r.tokensIn} | ${r.tokensOut} | ${usd(r.cost)} | ${r.stopped} |`);
}
// Keep the founder's own words if the report already has them: regenerating must never erase her choice.
const PLACEHOLDER = "_The founder writes this after reading the numbers above: which model for this job, why, and what evidence would change the choice._";
let choice = PLACEHOLDER;
if (existsSync(out)) {
  const prev = readFileSync(out, "utf8");
  const at = prev.indexOf("## Comparison and choice");
  if (at >= 0) {
    const kept = prev.slice(at + "## Comparison and choice".length).trim();
    if (kept && kept !== PLACEHOLDER) choice = kept;
  }
}
lines.push("", "## Comparison and choice", "", choice, "");

writeFileSync(out, lines.join("\n"));
console.log(`wrote ${out}`);
