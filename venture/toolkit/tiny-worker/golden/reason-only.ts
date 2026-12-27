/**
 * What the judge sees: only the reason from the worker's JSON answer line, never
 * the category or the prose around it (the category is checked in code).
 * Promptfoo runs this as the rubric assertion's transform:
 * `transform: file://golden/reason-only.ts`.
 */
export function reasonOf(output: string): string {
  const lines = output.trim().split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = (lines[i] ?? "").trim();
    if (!line.startsWith("{")) continue;
    try {
      const parsed = JSON.parse(line) as { reason?: unknown };
      if (typeof parsed.reason === "string" && parsed.reason.trim().length > 0) {
        return parsed.reason;
      }
    } catch {
      // Not JSON: keep looking further up.
    }
  }
  // No reason at all is itself a grading signal: the judge should mark it wrong.
  return "(the answer had no reason in the required JSON line)";
}

export default reasonOf;
