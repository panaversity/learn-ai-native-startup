// Why: shows one job from its first request to its end, wherever it ran. It reads our own log lines, which hold IDs,
// names of steps and times, and never a person's words.
//   npm run trace -- <correlation ID> [log file]     without a file it reads what is piped in, such as `wrangler tail --format json`
//   --otlp trace.json                                also writes it as OpenTelemetry, which any tracing tool can read
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { type Line, linesOf, toOtlp } from "../src/trace.ts";

const { values, positionals: [id, file] } = parseArgs({ allowPositionals: true, options: { otlp: { type: "string" } } });
if (!id) throw new Error("Give a correlation ID. It is in the table `usage`, in a log line, and the person sees it as \"Reference\"");
const lines = linesOf(readFileSync(file ?? 0, "utf8"), id);
if (!lines.length) throw new Error("No line in there has this ID");

const start = (l: Line) => l.at - (l.ms ?? 0);
const from = start(lines[0]!);
const clock = (ms: number) => (ms < 60_000 ? `${(ms / 1000).toFixed(2)} s` : ms < 3_600_000 ? `${(ms / 60_000).toFixed(1)} min` : `${(ms / 3_600_000).toFixed(1)} h`);
console.log("| After | Part | What | Took | How it went |\n| --- | --- | --- | --- | --- |");
for (const l of lines) console.log(`| ${clock(start(l) - from)} | ${l.event} | ${l.name ?? l.operation ?? l.what ?? l.status ?? l.model ?? ""} | ${l.ms === undefined ? "" : `${l.ms} ms`} | ${l.outcome ?? (l.event === "failed" ? l.error : l.ok === false ? "failed" : "")} |`);
if (values.otlp) {
  writeFileSync(values.otlp, JSON.stringify(toOtlp(lines, id)));
  console.log(`\nWritten to ${values.otlp}`);
}
