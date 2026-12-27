# Step 03: Code You Can Direct

**Done when (draft - rewrite in your own words):** `venture/toolkit/match-bank-line/` has a `SPEC.md` with at least six cases, a hand-written failing test per case, a `match.ts` that passes every test without any test being changed, and a `REVIEW.md` that names a real mistake the review caught; the ten practice questions are answered by me and scored; the step is tagged `step-03-done`.

## What I did
- Read the step README and the TypeScript it asks me to be able to read.
- Wrote `SPEC.md` for `matchBankLine`: 10 cases, including a split payment, a refund, a foreign currency, ambiguity and bad input.
- Wrote `match.test.ts` by hand **before any code** and saw it fail: `Cannot find module './match.js'`.
- My AI wrote `match.ts` until the 11 original tests passed. I reviewed it, found one real gap (transaction dates were not validated), added a failing test, fixed the code, and all 12 tests pass.
- Set up the folder as its own small project (`package.json`, `tsconfig.json`). `node_modules` is a local junction to tiny-worker's, so nothing was installed.

## My permissions in this session
- Ran `npm test` and `npm run typecheck` in `match-bank-line`.
- Created files under `venture/toolkit/match-bank-line/` only.
- Did not commit, tag or push; that is mine to do in GitHub Desktop.

## TypeScript ideas I can now read
- `type` aliases and unions (`MatchResult`), object shapes, and optional fields (`reference?: string`).
- Functions with typed parameters and return types; `async`/`await` (not needed here - the function is synchronous).
- Imports and exports, and how a Vitest test imports the module under test and fails loudly.

## Gilsdorf rounds
- **Round 1 (self-review, at the founder's request): 9/10.** Strong: the rules are one readable filter chain, uncertain cases are reported instead of guessed, and input is validated with clear errors. Gap: transaction dates were not validated; fixed and covered by a new test.

## Practice questions
- Score: 10/10
- Incorrect questions: none
- Missed domains: none

## What I would do differently
I would write the invalid-input tests for both sides - the line and the transaction - from the start, not only for the line.

## Reflection
**1. What did I learn?**
I learned how to direct an AI coding agent instead of depending on it to make every decision. I understood how to read TypeScript types, unions, and optional fields to follow what the code is doing. The most important lesson was that the specification and tests define what correct behaviour means, not simply code that runs. I also learned why awkward cases like refunds, split payments, equal transaction candidates, and foreign currencies must be considered before implementation. Passing tests is important, but reviewing the code against the specification can reveal missing cases and unexpected behaviour.

**2. What was hard, and how did I get past it?**
The hardest part was making every bookkeeping rule clear enough for the agent to implement correctly. I also had difficulty running the tests in a fresh folder without installing additional dependencies. I worked through the test setup and reviewed the results carefully. Even when all 11 tests passed, my review against the specification revealed that transaction dates were not properly validated. Instead of assuming the code was correct, I added a new failing test for that missing case and used it to guide the fix. This taught me not to depend only on a green test result.

**3. What will I learn next on my own?**
I will continue studying the tiny worker's main loop and its adapters until I can explain how each part works, rather than just understanding the overall flow. In Step 04, Agent Skills, I will continue using the same development habit: write the specification first, create failing tests, let the agent implement the solution, and review the final code against the requirements.
