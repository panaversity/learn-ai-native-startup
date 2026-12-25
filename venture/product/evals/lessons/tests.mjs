// Why: turns each candidate into questions for Promptfoo. Code decides whether an answer is right, and it never fails
// a run by itself: the gate (npm run learning -- record) compares the two answers to each case.
import { readFileSync } from "node:fs";

const { candidates, cases } = JSON.parse(readFileSync(process.env.GATE ?? new URL("./.gate.json", import.meta.url), "utf8"));
const right = (must) => { const fits = new RegExp(must, "i"); return [{ type: "javascript", value: (output) => fits.test(output) }]; };

export default candidates.flatMap((c) => [
  ...cases.flatMap((k) => ["without", "with"].map((how) => ({
    description: `${c.id} ${k.id} ${how}`, vars: { ask: k.ask, candidate: c.id, case: k.id, how, lesson: how === "with" ? c.body : "" }, assert: right(k.must),
  }))),
  { description: `${c.id} judge`, vars: { ask: "judge", candidate: c.id, case: "judge", how: "judge", lesson: c.body, evidence: c.evidence, proposer: c.proposer }, assert: [{ type: "regex", value: "^[1-5]$" }] },
]);
