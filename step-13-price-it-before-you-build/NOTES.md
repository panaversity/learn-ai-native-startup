# Step 13: Price It Before You Build — Notes

**Done when:** the cost model's tests pass, and the price per closed month comes from what real interviewees pay today, with their interview IDs.

**Status on 2026-12-22:** the cost model works. The price is a placeholder, because step 12's interviews haven't happened. Not tagged.

## What was done, and by whom

- The AI wrote the spec, the tests, the model and `first-price.md`. The step asks the founder to write the spec; the founder left it to the AI.

## Checks

- Tests written first and run against an empty model: 9 of 9 failed. That commit is `step-13: spec and failing tests for the cost model`.
- With the model built: 9 of 9 pass, and the type check is clean.
- With today's guesses a month costs $42.68, of which $40 is the accountant's review.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness of the code | 9 | 9 of 9 tests, one of them worked out by hand |
| Correctness of the price | 2 | Every input is a guess |
| Honesty | 9.5 | A quoted number without an interview ID is refused by the code |

## Open, and only the founder can do it

- [ ] At least five interviews, then set the price from what they pay
- [ ] Ask the accountant how long one review takes and what an hour costs
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
