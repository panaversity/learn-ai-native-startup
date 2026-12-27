// Score the tool-selection eval. The scoring is pure and testable; getting the
// model's choices needs a key (NEEDS HUMAN: npm run eval:selection with a key).
// Usage: npx tsx scripts/score-tool-selection.ts choices.json
// choices.json: { "1": "ask_books", "2": null, ... } keyed by the line number.

import { readFileSync } from "node:fs";

export type SelectionCase = { request: string; expected: string | null; note: string };

export function loadCases(): SelectionCase[] {
  return readFileSync(new URL("../evals/tool-selection.jsonl", import.meta.url), "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line) as SelectionCase);
}

export function score(cases: SelectionCase[], choices: Record<string, string | null>): {
  right: number;
  total: number;
  misses: Array<{ n: number; request: string; expected: string | null; got: string | null }>;
} {
  const misses: Array<{ n: number; request: string; expected: string | null; got: string | null }> = [];
  cases.forEach((c, i) => {
    const n = i + 1;
    const got = choices[String(n)] ?? null;
    if (got !== c.expected) misses.push({ n, request: c.request, expected: c.expected, got });
  });
  return { right: cases.length - misses.length, total: cases.length, misses };
}

if (process.argv[1]?.endsWith("score-tool-selection.ts")) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: npx tsx scripts/score-tool-selection.ts choices.json");
    console.error("Make the model choose first (needs a key), then score its choices. Never write choices by hand.");
    process.exit(1);
  }
  const result = score(loadCases(), JSON.parse(readFileSync(file, "utf8")) as Record<string, string | null>);
  console.log(`Tool selection: ${result.right} of a possible ${result.total} (target: at least 18)`);
  for (const miss of result.misses) console.log(`  ${miss.n}. expected ${miss.expected ?? "no tool"}, got ${miss.got ?? "no tool"}: ${miss.request}`);
}
