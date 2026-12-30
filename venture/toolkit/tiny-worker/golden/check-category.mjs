// The code check: the category is exactly right, or not. No model involved.
// Kept in step with src/answer.ts (tested there).
export default function (output, context) {
  const expected = String(context.vars.expected ?? "").trim().toUpperCase();
  const text = String(output ?? "").replace(/\*\*/g, "").trim();
  const head = text.match(/^\s*(\d{4}|ASK)\b/i);
  const code = head ? head[1].toUpperCase() : null;
  if (!expected) return { pass: false, score: 0, reason: "expected is empty" };
  if (code === null) return { pass: false, score: 0, reason: "no code or ASK at the start of the answer" };
  return code === expected
    ? { pass: true, score: 1, reason: `category ${code} is right` }
    : { pass: false, score: 0, reason: `worker said ${code}, expected ${expected}` };
}
