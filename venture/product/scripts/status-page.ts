// Why: tells customers what is happening, from a place that still works when ours doesn't. It writes one plain page, and sends nothing.
//   npm run status -- working
//   npm run status -- trouble "Closes are slow. Your records are safe. Next news at 15:00 UTC."
//   npm run status -- down "..."
// The page is venture/status/index.html. The founder puts it online: docs/runbook.md, "Tell customers".
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const STATES = { working: ["Everything works", "#1a7f37"], trouble: ["Something isn't right", "#9a6700"], down: ["CloseBook is down", "#cf222e"] } as const;
const [state, words = ""] = process.argv.slice(2) as [keyof typeof STATES, string?];
if (!(state in STATES) || (state !== "working" && !words.trim())) throw new Error('Say: working, trouble or down. For the last two add a sentence in quotes: what customers notice, whether their records are safe, and when the next news comes');
if (/@|https?:|\b[0-9a-f]{8}-[0-9a-f]{4}-/i.test(words)) throw new Error("No address, link or ID on a public page. Never name a shop");

const dir = new URL("../../status/", import.meta.url);
mkdirSync(dir, { recursive: true });
type News = { at: string; state: keyof typeof STATES; words: string };
let past: News[] = [];
try { past = JSON.parse(readFileSync(new URL("history.json", dir), "utf8")); } catch { /* the first time */ }
past = [{ at: new Date().toISOString(), state, words: words.trim() || "Everything works." }, ...past].slice(0, 50);
writeFileSync(new URL("history.json", dir), `${JSON.stringify(past, null, 2)}\n`);

const text = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const when = (iso: string) => `<time datetime="${iso}">${iso.slice(0, 10)}, ${iso.slice(11, 16)} UTC</time>`;
const [title, color] = STATES[state];
writeFileSync(new URL("index.html", dir), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>CloseBook status: ${title}</title>
<style>:root{color-scheme:light dark}body{font:1rem/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem}h1{border-left:.5rem solid ${color};padding-left:.75rem}li{margin:.75rem 0}time{display:block;opacity:.8;font-size:.9rem}</style>
</head>
<body>
<h1>${title}</h1>
<p>${text(past[0]!.words)}</p>
<p>A person writes this page, so it says when it was last looked at: ${when(past[0]!.at)}</p>
<h2>Before</h2>
<ul>
${past.slice(1).map((n) => `<li>${when(n.at)} <strong>${STATES[n.state][0]}.</strong> ${text(n.words)}</li>`).join("\n") || "<li>Nothing yet.</li>"}
</ul>
</body>
</html>
`);
console.log(`venture/status/index.html says "${title}". Put it online now: customers don't see this file.`);
