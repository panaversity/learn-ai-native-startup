// Why: how much personal data do the rules and the filter find in texts like ours? Run: npm run eval:privacy
//   Without PRIVACY_FILTER_URL only the rules are measured. Start the filter: docs/privacy-filter-eval.md
import { readFileSync } from "node:fs";
import { combine, type Span } from "../src/privacy/rules.ts";

const LABELS = ["private_person", "private_address", "private_email", "private_phone", "account_number", "secret"] as const;
const texts = readFileSync("evals/privacy/texts.txt", "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((line) => {
  const [source, hard, ...rest] = line.split("|");
  const gold: Span[] = [];
  let text = "";
  for (const part of rest.join("|").split(/(\{\w+:[^}]+\})/)) {
    const m = /^\{(\w+):([^}]+)\}$/.exec(part);
    if (m) gold.push({ label: m[1] as Span["label"], start: text.length, end: text.length + m[2]!.length, score: 1 });
    text += m ? m[2] : part;
  }
  return { source: source!, hard: hard!, text, gold };
});

type Way = { name: string; find(text: string): Promise<Span[]> };
const url = process.env.PRIVACY_FILTER_URL;
const cache = new Map<string, Span[]>();
async function model(text: string, threshold: number): Promise<Span[]> {
  const key = `${threshold} ${text}`;
  if (!cache.has(key)) {
    const r = await fetch(`${url}/spans`, { method: "POST", body: JSON.stringify({ text, threshold }) });
    if (!r.ok) throw new Error(`The filter answered ${r.status}`);
    cache.set(key, ((await r.json()) as { spans: Span[] }).spans.filter((s) => (LABELS as readonly string[]).includes(s.label)));
  }
  return cache.get(key)!;
}
const ways: Way[] = [{ name: "rules", find: async (t) => combine(t, [], LABELS) }];
if (url) for (const least of [0.05, 0.3, 0.5, 0.9]) ways.push(
  { name: `model ${least}`, find: (t) => model(t, least) },
  { name: `both ${least}`, find: async (t) => combine(t, await model(t, least), LABELS) });

const percent = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");
/** Found means that every letter of it was marked, under whatever label: a half-hidden name isn't hidden. */
const whole = (marks: Span[], g: Span) => Array.from({ length: g.end - g.start }, (_, i) => g.start + i).every((at) => marks.some((m) => m.start <= at && at < m.end));
const from = Date.now();
console.log(`${texts.length} texts, ${texts.flatMap((t) => t.gold).length} personal parts\n\n| How | ${LABELS.map((l) => `${l} recall`).join(" | ")} | All recall | Precision | Clean texts marked |\n| --- |${" --- |".repeat(LABELS.length + 3)}`);
const missed = new Map<string, string[]>();
const wrong = new Map<string, string[]>();
for (const way of ways) {
  const [found, all] = [new Map<string, number>(), new Map<string, number>()];
  let [marks, right, touched] = [0, 0, 0];
  for (const t of texts) {
    const spans = await way.find(t.text);
    for (const g of t.gold) {
      all.set(g.label, (all.get(g.label) ?? 0) + 1);
      if (whole(spans, g)) found.set(g.label, (found.get(g.label) ?? 0) + 1);
      else missed.set(way.name, [...(missed.get(way.name) ?? []), `${t.hard}: ${t.text.slice(g.start, g.end)}`]);
    }
    marks += spans.length;
    const good = spans.filter((s) => t.gold.some((g) => s.start < g.end && g.start < s.end));
    right += good.length;
    for (const s of spans) if (!good.includes(s)) wrong.set(way.name, [...(wrong.get(way.name) ?? []), `${t.hard}: ${t.text.slice(s.start, s.end)} (${s.label})`]);
    if (!t.gold.length && spans.length) touched += 1;
  }
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  console.log(`| ${way.name} | ${LABELS.map((l) => percent(found.get(l) ?? 0, all.get(l) ?? 0)).join(" | ")} | ${percent(sum(found), sum(all))} | ${percent(right, marks)} | ${touched} of ${texts.filter((t) => !t.gold.length).length} |`);
}
const list = (title: string, m: Map<string, string[]>, name: string) => console.log(`\n${title}, ${name}:\n${(m.get(name) ?? ["none"]).sort().map((x) => `- ${x}`).join("\n")}`);
const show = url ? "both 0.5" : "rules";
list("Missed", missed, show);
list("Marked, and not personal", wrong, show);
if (url) {
  const [letters, asked] = [texts.reduce((n, t) => n + t.text.length, 0), cache.size / texts.length];
  const { memoryMb } = (await (await fetch(`${url}/ready`)).json()) as { memoryMb: number };
  console.log(`\n${Math.round((Date.now() - from) / cache.size)} ms for a text, ${Math.round(((Date.now() - from) * 1000) / letters / asked)} ms for 1,000 characters, ${memoryMb} MB of memory`);
}
