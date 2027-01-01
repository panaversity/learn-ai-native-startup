// Why: turns Promptfoo's results into eval-report.md, with the held-out score
// kept apart. Usage: node eval/report.ts results.json held-out.json

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { PRICES } from "../src/price.ts";

export type Row = {
  model: string;
  id: string;
  kind: string;
  line: string;
  expected: string;
  got: string;
  categoryPass: boolean;
  reasonPass: boolean | null;
  costUsd: number;
  tokens: number;
};

type RawResult = {
  provider: { label?: string; id: string };
  vars: { id: string; kind: string; line: string; expected: string };
  response?: {
    output?: { category?: string | null; stopReason?: string };
    error?: string;
    cost?: number;
    tokenUsage?: { total?: number };
  };
  error?: string;
  gradingResult?: {
    componentResults?: { pass: boolean; assertion?: { type?: string } }[];
  };
};

export function readRows(json: string): Row[] {
  const raw = JSON.parse(json) as { results: { results: RawResult[] } };
  return raw.results.results.map((r) => {
    const check = (type: string) =>
      r.gradingResult?.componentResults?.find((c) => c.assertion?.type === type)?.pass;
    const output = r.response?.output;
    return {
      model: r.provider.label ?? r.provider.id,
      id: r.vars.id,
      kind: r.vars.kind,
      line: r.vars.line,
      expected: r.vars.expected,
      got: output?.category ?? `(no category: ${output?.stopReason ?? r.response?.error ?? r.error ?? "unknown"})`,
      // Why: a run that errored has no checks. It counts as wrong, never as absent.
      categoryPass: check("javascript") ?? false,
      reasonPass: check("llm-rubric") ?? null,
      costUsd: r.response?.cost ?? 0,
      tokens: r.response?.tokenUsage?.total ?? 0,
    };
  });
}

const usd = (n: number) => `$${n.toFixed(6)}`;
const cell = (s: string) => s.replaceAll("|", "\\|").replaceAll("\n", " ");

export function section(title: string, rows: Row[]): string {
  const models = [...new Set(rows.map((r) => r.model))];
  const summary = models.map((model) => {
    const mine = rows.filter((r) => r.model === model);
    const right = mine.filter((r) => r.categoryPass).length;
    const judged = mine.filter((r) => r.reasonPass !== null);
    const sound = judged.filter((r) => r.reasonPass).length;
    const cost = mine.reduce((total, r) => total + r.costUsd, 0);
    return `| ${model} | ${right} of ${mine.length} | ${sound} of ${judged.length} | ${usd(cost)} | ${usd(cost / mine.length)} |`;
  });
  const failures = rows
    .filter((r) => !r.categoryPass || r.reasonPass === false)
    .map((r) => {
      const what = r.categoryPass ? "reason" : "category";
      return `| ${r.model} | ${r.id} (${r.kind}) | ${cell(r.line)} | ${what} | ${cell(r.expected)} | ${cell(r.got)} |`;
    });
  return [
    `## ${title}`,
    "",
    "| Model | Right category | Sound reason | Total cost | Cost per job |",
    "| --- | --- | --- | --- | --- |",
    ...summary,
    "",
    ...(failures.length === 0
      ? ["No failures."]
      : [
          "| Model | Case | Bank line | What failed | Right answer | Worker's answer |",
          "| --- | --- | --- | --- | --- | --- |",
          ...failures,
        ]),
    "",
    "<details><summary>Tokens and cost of each case</summary>",
    "",
    "| Model | Case | Tokens | Cost |",
    "| --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.model} | ${r.id} | ${r.tokens} | ${usd(r.costUsd)} |`),
    "",
    "</details>",
    "",
  ].join("\n");
}

if (import.meta.main) {
  const [main = "results.json", heldOut = "held-out.json"] = process.argv.slice(2);
  const rows = readRows(readFileSync(main, "utf8"));
  const parts = [
    "# Eval report: categorize one bank line",
    "",
    `Written on ${new Date().toISOString().slice(0, 10)} by \`eval/report.ts\`. Costs are the worker's own calls at list price, without the judge. On a free plan nothing was charged.`,
    "",
    ...Object.entries(PRICES).filter(([model]) => rows.some((r) => r.model === model)).map(
      ([model, p]) => `- ${model}: $${p.input} in and $${p.output} out, per million tokens`,
    ),
    "",
    section("Cases we may improve on", rows),
  ];
  parts.push(
    existsSync(heldOut)
      ? section("Held-out cases", readRows(readFileSync(heldOut, "utf8")))
      : "## Held-out cases\n\nNot run yet.\n",
  );
  writeFileSync("eval-report.md", parts.join("\n"));
  console.log("Wrote eval-report.md");
}
