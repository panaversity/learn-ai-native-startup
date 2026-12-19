# Step 3: Code You Can Direct

**Done when:** `venture/toolkit/match-bank-line/` has a one-page `SPEC.md` with at least six cases (including the awkward ones: two possible matches, a split payment, a refund and another currency), `match.test.ts` committed failing before any code, `match.ts` that passes every test without a test being changed, and `REVIEW.md` naming at least one real mistake the review caught.

## What I did

- **Function:** `matchBankLines(lines, recorded, businessCurrency)` in `venture/toolkit/match-bank-line/`. For each bank or wallet line (bank, JazzCash, Easypaisa, Raast) it says which recorded entry it is, that there is none, or that it is ambiguous. It only suggests; the owner confirms. Amounts are whole paisa, so there is no rounding.
- **Spec first:** `SPEC.md`, 10 rules and 15 cases, including the awkward ones (two possible matches, a split payment, a refund, another currency, one entry claimed by two lines, a date that doesn't exist). Rule behind every choice: a wrong match is worse than no match. The rules are a **draft**: my founding partner and a qualified accountant must check them.
- **Who wrote what (honest):** at my request, Claude drafted the spec and the tests as well as the code, and I reviewed them. The step asks the founder to write the spec and tests by hand; I chose to delegate the drafting and own the review.
- **Tests first:** `match.test.ts` (one test per case, 15 tests) was committed with a placeholder `match.ts` that only throws, and all 15 failed. The history shows it: commit "spec and failing tests ... (15 of 15 fail, no code yet)" comes before the code commit.
- **Code:** Claude wrote `match.ts`. First run: 14 passed, 1 failed (14b, a date that doesn't exist). Fixed; 15 of 15 passed, and the test file was not touched by the code commit. Typecheck clean.
- **Review:** `REVIEW.md` with the checklist. Mistake caught: `2026-02-30` was accepted, because JavaScript rolls it over to 2 March. Four more findings left for me to decide (duplicate ids, currency case, a reference losing to rule 7, an error message).
- **Co-founder talk (prompt 6):** the failure that would hurt a customer most and wasn't tested: a payment across the month or year end, since the monthly close is exactly there. Added as test 15; 16 of 16 pass. The part of the code I must be able to explain is the `claims` map (rule 7), explained in `REVIEW.md`.
- **Reading TypeScript (prompt 2):** `typescript-reading-notes.md` in this folder, six ideas with exercises from my own code.

## Gilsdorf round (Claude's end-of-step check, 2026-12-09)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9.5 | 16 of 16 tests pass; every spec case has a test; tests committed failing before code; the one first-run failure was a real bug, fixed without touching a test; typecheck clean. |
| Safety and privacy | 9.5 | Made-up ids and amounts only; no key, no person, no shop; the function has no side effects and never guesses between entries. Rules marked as a draft for a qualified accountant. |
| Clarity | 9 | Each rule in the spec maps to a commented line in the code; `REVIEW.md` explains the hardest part. Loses half a point because four review findings are still open decisions. |

Still open: findings 2 to 5 in `REVIEW.md` (my decisions); the founding partner and an accountant have not checked the rules.

## Practice questions

**Score: 7 of 10.** Wrong: Q1 (Domain 1), Q2 (Domain 1), Q3 (Domain 1). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## Key words, in my own words

- **Spec:** specs are the plans before code.
- **Failure test:** a test that fails when the code or check doesn't run successfully.
- **Type:** number.
- **async / await:** code that waits for something to render.
- **Review:** to check something.

## What I would do differently

I'd write some of the spec cases myself before letting Claude draft them.

## Reflection

- **What I learned:** I learned that the test comes before the code, so that we learn to think like a real bug tester.
- **What was hard and how I got past it:** it was hard to read TypeScript because I studied it a year ago.
- **What I will learn next on my own:** I will learn to build a new FDE step by step.
