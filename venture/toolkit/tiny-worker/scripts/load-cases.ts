import { readFileSync } from "node:fs";

// Promptfoo runs this config in its own process and does not read .env itself.
// The provider loads it too, but the judge needs its key before any test runs.
try {
  process.loadEnvFile(".env");
} catch {
  // No .env: Promptfoo's own providers will say what key is missing.
}

type GoldenCase = {
  id: string;
  kind: string;
  bank_line: string;
  expected: string;
  held_out: boolean;
};

const cases = readFileSync(new URL("../golden/cases.jsonl", import.meta.url), "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => JSON.parse(line) as GoldenCase);

const includeHeldOut = process.env.INCLUDE_HELD_OUT === "1";
const withJudge = process.env.WITH_JUDGE === "1";
const judgeModel = process.env.JUDGE_MODEL ?? "anthropic:claude-sonnet-5-5";

// Promptfoo's Google provider reads GOOGLE_API_KEY, which may already be set on
// the machine to a different project's restricted key. Use the eval key saved in
// .env for a Google judge instead.
if (withJudge && judgeModel.startsWith("google:")) {
  const judgeKey = process.env.JUDGE_API_KEY ?? process.env.OPENAI_COMPAT_API_KEY;
  if (judgeKey) process.env.GOOGLE_API_KEY = judgeKey;
}

/**
 * Promptfoo tests, loaded from the golden set. Held-out cases stay out unless
 * INCLUDE_HELD_OUT=1. The judge runs only when WITH_JUDGE=1 and a key exists.
 */
export default cases
  .filter((c) => includeHeldOut || !c.held_out)
  .map((c) => ({
    description: `${c.id} (${c.kind}${c.held_out ? ", held out" : ""})`,
    vars: {
      id: c.id,
      bank_line: c.bank_line,
      expected: c.expected,
      kind: c.kind,
      held_out: String(c.held_out),
    },
    ...(withJudge ? { options: { provider: judgeModel } } : {}),
    assert: [
      { type: "javascript", value: "file://golden/assert-category.ts" },
      // The judge grades the reason only: the transform hands it the reason field,
      // not the category or the prose around it.
      ...(withJudge
        ? [{ type: "llm-rubric", value: "file://golden/reason-rubric.txt", transform: "file://golden/reason-only.ts" }]
        : []),
    ],
  }));
