// Reads the worker's answer in the format the eval asks for:
// "<4-digit code> <name>. Because: ..." or "ASK. Because: ...".
export type ParsedAnswer = { code: string | null; reason: string };

export function parseAnswer(answer: string | null): ParsedAnswer {
  if (!answer) return { code: null, reason: "" };
  const text = answer.replace(/\*\*/g, "").trim();
  const head = text.match(/^\s*(\d{4}|ASK)\b/i);
  const because = text.match(/because:?\s*([\s\S]*)$/i);
  return { code: head ? head[1]!.toUpperCase() : null, reason: (because?.[1] ?? "").trim() };
}

/** The code check: exact category (or ASK) or not. No model involved. */
export function checkCategory(answer: string | null, expected: string): { pass: boolean; reason: string } {
  const exp = expected.trim().toUpperCase();
  if (!exp) return { pass: false, reason: "expected is empty: the founder and the expert fill it" };
  const { code } = parseAnswer(answer);
  if (code === null) return { pass: false, reason: "no code or ASK at the start of the answer" };
  return code === exp
    ? { pass: true, reason: `category ${code} is right` }
    : { pass: false, reason: `worker said ${code}, expected ${exp}` };
}
