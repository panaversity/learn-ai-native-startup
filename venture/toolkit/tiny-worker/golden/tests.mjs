// Loads the golden set for Promptfoo. Held-out cases are skipped unless HELD_OUT=1,
// so we never look at them while improving the worker.
// Refuses to run if any case's "expected" is empty: right answers come from the
// founder and the expert, never from the AI.
//   GOLDEN_FILE  another cases file (the wiring check uses a synthetic one)
//   HELD_OUT=1   run ONLY the held-out cases
//   NO_JUDGE=1   skip the model-graded reason check (code check only, no grader calls)
import { readFileSync } from "node:fs";

export default async function loadTests() {
  const file = process.env.GOLDEN_FILE ?? "golden/cases.jsonl";
  const heldOut = process.env.HELD_OUT === "1";
  const cases = readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
  if (cases.length === 0) throw new Error(`${file} has no cases`);
  const empty = cases.filter((c) => !String(c.expected ?? "").trim()).map((c) => c.id);
  if (empty.length) {
    throw new Error(`Fill "expected" with your expert first. Empty in: ${empty.join(", ")}`);
  }
  return cases
    .filter((c) => Boolean(c.held_out) === heldOut)
    .map((c) => ({
      description: `${c.id} (${c.kind})${c.held_out ? " [held out]" : ""}`,
      vars: { line: c.line, expected: String(c.expected).toUpperCase(), case_id: c.id, kind: c.kind },
      assert: [
        { type: "javascript", value: "file://golden/check-category.mjs", metric: "category" },
        ...(process.env.NO_JUDGE === "1"
          ? []
          : [{
              type: "llm-rubric",
              metric: "reason",
              value:
                "The answer is for a small Pakistani kiryana (grocery) shop's books. The right category is {{expected}} " +
                "(ASK means the worker should ask the owner before recording). Grade ONLY the reason after 'Because:'. " +
                "SOUND: it names the fact in the bank line that decides the category and is true for a small shop. " +
                "WEAK: vague or generic, but not false. WRONG: false, invented, or argues for a different category. " +
                "Pass only if SOUND. Start your reason with SOUND, WEAK or WRONG.",
            }]),
      ],
    }));
}
