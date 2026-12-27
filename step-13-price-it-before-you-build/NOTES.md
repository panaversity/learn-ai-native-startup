# Step 13: Price It Before You Build

**Done when (drafted with my AI, confirm it is yours):** `venture/toolkit/cost-model/` has a SPEC, a tested model and passing tests; `venture/docs/first-price.md` sets a first price with Contribution I for one customer, every assumption labelled, and the line that matters most named with how I will test it.

## What I did (with my AI, 19-20 Dec 2026)

- `cost-model/SPEC.md` (drafted for me: the step wants my spec), `src/model.ts` (cost in micro-dollars as the sum of its parts, contribution, sensitivity), `src/prices.ts` (one place, dated), `src/job.ts` (the Ledger Desk job, every input labelled) and `src/run.ts` (the numbers).
- Tests first: 4 pass, typecheck clean (total = sum of parts, a negative contribution below cost, one assumption changes only what it should, sensitivity moves the right way).
- `first-price.md`: PKR 2,500 a closed month (my hypothesis), cost $5.2075 a month, contribution **+$3.7211**, and the review line at 96% - negative at double.
- 20 Dec 2026: the anchor is now **quoted** from real interviews - INT-03 pays about PKR 12,000 a month, INT-05 about PKR 15,000 - five to six times my price. A scenario table shows the contribution at each; whether to move the price is my decision.

## What is not proven

- The review time and rate are guessed (30 min at $10/h); nobody timed a review.
- The model token counts per job are guessed.
- The price is my hypothesis; the two quoted anchors say it may be too low, which is not yet tested with an owner.

## NEEDS HUMAN

1. ~~Replace the guessed anchor with interview quotes~~ done 20 Dec: INT-03 (12,000) and INT-05 (15,000); the price stayed 2,500 by my decision.
2. Time one real review (the prototype or an expert) to replace the 30 minutes, and get a real accountant fee quote - the investor line I would attack is the review (96% of cost).
3. An accountant to commit to the review the promise names.
4. ~~Practice questions (11); then commit, tag `step-13-done`, push~~ done: practice 11/11 and `step-13-done` exists.

## Gilsdorf rounds

- **Round 1: 9/10.** Strong: tests before code, labels on every input, one prices file, and the sensitivity finds the real risk. Below 10: the inputs are guesses.

## Practice questions

Practice: 11/11
Missed: none (answered on my own, all eleven, before opening the answers)

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would time one real review and get a real accountant fee quote before trusting the margin, because the review line at 96% decides it and both inputs are still guesses. I would replace the guessed model token counts with measured ones. I would still treat PKR 2,500 as a hypothesis and test it with an owner before moving it, since two quoted anchors are not a decision.

## Reflection

(drafted by my AI from my notes, read and approved by me, 20 Dec 2026)

- What I learned: a price is a hypothesis, and the cost model shows which line decides it - review was 96% of the cost, so the margin lives or dies on review minutes and the reviewer's fee, not on model tokens.
- What was hard and how I got past it: the anchor. I first priced from a guess (PKR 2,500); when the interviews showed owners paying 12,000-15,000, the easy move was to raise it, but I kept 2,500 as a test with an owner, because two quotes are not a decision.
- What I will learn next on my own: measure one real review (its minutes and the accountant's fee) in step 14, and ask an owner what they think of the price.
