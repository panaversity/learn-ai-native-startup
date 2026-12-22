// Why: loads the golden set, and refuses to score against missing or misspelled
// answers. HELD_OUT=1 loads only the held-out cases.

import { readFileSync } from "node:fs";
import { runTool } from "../src/tool.ts";

export type GoldenCase = {
  id: string;
  kind: "common" | "awkward" | "costly";
  held_out: boolean;
  business: string;
  line: string;
  note: string;
  expected: string;
};

export function parseCases(jsonl: string): GoldenCase[] {
  return jsonl.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as GoldenCase);
}

export function checkAnswers(cases: GoldenCase[]): void {
  const empty = cases.filter((c) => !c.expected.trim()).map((c) => c.id);
  if (empty.length > 0) {
    throw new Error(
      `No right answer yet for: ${empty.join(", ")}. The founder and the expert fill in ` +
        `"expected" in golden/cases.jsonl (see golden/README.md).`,
    );
  }
  for (const c of cases) {
    const chart = JSON.parse(runTool("lookupCategories", { business: c.business })) as {
      accounts: string[];
    };
    if (!chart.accounts.includes(c.expected)) {
      throw new Error(`${c.id}: "${c.expected}" is not in the chart of accounts.`);
    }
  }
}

/** Promptfoo calls this to get its tests. */
export default function tests() {
  const file = new URL("../golden/cases.jsonl", import.meta.url);
  const all = parseCases(readFileSync(file, "utf8"));
  checkAnswers(all);
  const heldOut = process.env.HELD_OUT === "1";
  return all
    .filter((c) => c.held_out === heldOut)
    .map((c) => ({ description: c.id, vars: { ...c }, metadata: { id: c.id, kind: c.kind } }));
}
