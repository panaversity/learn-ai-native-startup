# Step 03: Code You Can Direct — Notes

**Done when:** `venture/toolkit/match-bank-line/` has a one-page spec, tests that were committed before the code and all pass unchanged, and a review that names a real mistake.

**Status on 2026-12-22:** built and tested. Not finished and not tagged: the founder's own parts, listed below, are open.

## What was done, and by whom

The step asks the founder to write the spec and tests by hand. The founder asked the AI to do as much as it could, so **the AI wrote the spec, the tests and the code**, and this note says so.

- An AI playing a bookkeeping expert drafted the matching rules and cases. It isn't a qualified accountant, and its rules are a draft.
- `SPEC.md`: nine rules and 17 cases, six of them awkward (two possible matches, a refund, a fee, another currency, a reference that disagrees, one payment for two invoices).
- `match.test.ts`: one test per case. With no code written, all 17 failed.
- `match.ts`: all 17 pass, and the strict type check passes.

**How we know the tests came first:** commit `a7f1a34` holds the spec, the failing tests and a stub that only throws. The code arrives in the next commit, which doesn't touch the tests.

## What the AI's review found

Four gaps that pass every test, in `REVIEW.md`. The worst is a reference the bank cut short: "INV-104" arriving as "INV-10" gives a confident wrong match.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | 17 of 17 tests pass, but gap 1 can still give a wrong match |
| Safety and privacy | 9.5 | Made-up data only; it suggests and never posts |
| Clarity | 9 | One page of spec; every rule in the code points to its number |

## Open, and only the founder can do it

- [ ] Read `SPEC.md` and `match.test.ts`; change what you disagree with
- [ ] Part 2 of `REVIEW.md`
- [ ] Decide which gap to close (the "one more test" of the co-founder talk)
- [x] Confirm or change the step 3 row in the decision log: confirmed on 2026-12-27, with my reason
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
