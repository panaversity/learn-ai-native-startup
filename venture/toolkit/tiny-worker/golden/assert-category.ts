import { checkCategory } from "./check.js";

/**
 * The Promptfoo code assertion: the category must be exactly right.
 * A judge is only used for the reason, in its own assertion.
 */
export default function assertCategory(
  output: string,
  context: { vars: Record<string, unknown> },
): { pass: boolean; score: number; reason: string } {
  return checkCategory(output, String(context.vars.expected ?? ""));
}
