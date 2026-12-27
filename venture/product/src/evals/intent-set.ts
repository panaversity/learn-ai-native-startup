// Step 38: the intent eval set. Twenty customer intents, each with the parts a
// good layout should produce. The model's choice is scored by code, never by a judge.

import { z } from "zod";
import { PART_NAMES } from "../dashboard/types.js";

export const intentSchema = z
  .object({
    id: z.string().min(1),
    intent: z.string().min(1),
    /** The parts that should appear; empty means no screen is needed. */
    expected_parts: z.array(z.enum(PART_NAMES)),
    /** The founder's own intent (their words). */
    founder: z.boolean().optional(),
    /** An AI-drafted intent the founder has not confirmed yet. */
    assumed: z.boolean().optional(),
  })
  .strict()
  .refine((row) => !(row.founder && row.assumed), { message: "founder and assumed are exclusive" });

export type Intent = z.infer<typeof intentSchema>;

/** Reads the JSONL set, naming the line on any bad row. */
export function parseIntents(jsonl: string): Intent[] {
  return jsonl
    .split("\n")
    .filter((line) => line.trim())
    .map((line, index) => {
      try {
        return intentSchema.parse(JSON.parse(line));
      } catch (error) {
        throw new Error(`intent line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
}

export type IntentResult = { id: string; intent: string; passed: boolean; missing: string[]; unexpected: string[] };
export type IntentScore = { total: number; passed: number; results: IntentResult[] };

/**
 * Scores each intent by the SET of parts chosen (order does not matter).
 * A miss lists the parts missing and the parts it should not have shown.
 */
export function scoreIntents(intents: Intent[], chosen: Record<string, string[]>): IntentScore {
  const results = intents.map((row) => {
    const got = new Set<string>(chosen[row.id] ?? []);
    const want = new Set<string>(row.expected_parts);
    const missing = [...want].filter((part) => !got.has(part));
    const unexpected = [...got].filter((part) => !want.has(part));
    return { id: row.id, intent: row.intent, passed: missing.length === 0 && unexpected.length === 0, missing, unexpected };
  });
  return { total: results.length, passed: results.filter((result) => result.passed).length, results };
}

/** The score in a few lines, with every miss explained by its missing and extra parts. */
export function formatIntentScore(score: IntentScore): string {
  const lines = [`Intent eval: ${score.passed} of ${score.total} passed.`];
  for (const result of score.results.filter((row) => !row.passed)) {
    const why = [
      result.missing.length > 0 ? `missing ${result.missing.join(", ")}` : "",
      result.unexpected.length > 0 ? `unexpected ${result.unexpected.join(", ")}` : "",
    ].filter(Boolean).join("; ");
    lines.push(`- ${result.id} "${result.intent}": ${why}`);
  }
  return lines.join("\n");
}
