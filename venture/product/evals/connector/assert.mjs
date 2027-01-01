// Why: hands what Promptfoo got back to our own judge.
import { CASES } from "./cases.mjs";
import { problems } from "./judge.mjs";

export default function assertion(_output, { vars, providerResponse }) {
  const c = CASES.find((x) => x.id === vars.id);
  const { reply, tools } = providerResponse?.metadata ?? {};
  if (!c || !reply) return { pass: false, score: 0, reason: "There is no answer to judge" };
  const wrong = problems(c, reply, tools);
  return { pass: !wrong.length, score: wrong.length ? 0 : 1, reason: wrong.join("; ") || "right" };
}
