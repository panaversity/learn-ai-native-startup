# Step 45: Your Moat

## Practice questions

Practice: 14 of 14 (1 A, 2 D, 3 B C, 4 C, 5 D, 6 A, 7 B, 8 C, 9 B, 10 A, 11 C, 12 D, 13 B, 14 C)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## Build: the edge-case suite (agent side)

**Done when:** TO CONFIRM (founder): the sentence is written at the top of this file by the founder.

**What was built (agent side only):**

- `venture/product/src/moat/edge-cases.ts`: the loader and runner. It validates each JSONL row (id, description, input, expected, source `expert` or `observed`, domain version, category), refuses an unapproved category, a draft the expert has not confirmed, an unsourced case, a duplicate id and a malformed line (each named by line number), and reports pass or fail per case with the expected and the got answer. A count check holds the README's target of at least twenty real cases.
- `venture/product/test/moat/edge-cases.test.ts`: 15 behavioural tests (a passing set, a failing case named, a malformed line named, an unapproved category, a draft refused, an unsourced case, a duplicate id, an empty set, spacing versus wording, an answerer that throws, an async answerer).
- `venture/product/evals/edge-cases.jsonl`: three **SYNTHETIC** examples, labelled, never a real customer, showing the format only.
- `venture/docs/edge-cases.md`: the template for the founder's and expert's real cases (what makes it a moat case, how one is added, the field table, a per-case template, and the founder's sections left blank).

**Verified:** `npx vitest run test/moat` - 15 passed. `.\node_modules\.bin\tsc --noEmit` - clean.

**TO CONFIRM (founder):**

- The real expert cases, at least twenty, with the expert's expected answer for each. I did not invent them; the JSONL examples are synthetic.
- The approved categories (the loader refuses anything else).
- The domain version the cases are written against.
- The five-moat scores (0 to 3) and the weakest moat with one action and a date to score it again.
- Which failed case becomes which KSoR document or skill, and its version.

**What is left:**

- The founder and expert add the real cases; each worker failure becomes an approved KSoR procedure or skill.
- Run the suite on the worker and on a plain model, then on the worker's second qualified model, and record the differences in `venture/docs/edge-cases.md`.
- Put the suite in CI.
- The rest of step 45: the external adapter, the integration audit, `growth-and-platform-risk.md`, `moat.md` and the decision log.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would collect the real expert cases first, because the loader only has three synthetic examples and the step needs at least twenty real ones with the expert's expected answer. I would run the suite on the worker, on a plain model and on the worker's second qualified model and record the differences before scoring the five moats. I would also finish the rest of the step, the external adapter, the integration audit, `growth-and-platform-risk.md`, `moat.md` and the decision-log rows, since only the edge-case suite is built so far.

## Reflection

1. I learned that a company's competitive advantage can come from solving difficult edge cases, building switching costs, and creating valuable integrations. I also learned that founders need pivot triggers and a moat scorecard to evaluate their position.
2. The difficult part was understanding what makes a product genuinely difficult to replace. I understood that simply having more features does not create a strong competitive advantage. Deep customer understanding and reliable workflows matter too.
3. I will explore competitive advantage, customer retention, switching costs, integration strategies, and product differentiation.
