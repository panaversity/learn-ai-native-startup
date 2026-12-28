# Step 13: Price It Before You Build — Notes

**Done when:** the cost model's tests pass, and the price per closed month comes from what real interviewees pay today, with their interview IDs.

**Status on 2026-12-28:** the founder has set a price from five interviews, and the cost model works in rupees. The founder chose to be paid beside the shop's accountant, not instead of them. Where the review time and fees came from is left open on purpose, so they stay `guessed`. The line that matters most among the costs is review time, and it will be timed on the first three closes.

## What was done, and by whom

- The AI wrote the spec, the tests, the model and `first-price.md`. The step asks the founder to write the spec; the founder left it to the AI.
- On 2026-12-28 the founder set the price and gave the reasons, before the AI argued. The AI added the Pakistan case, worked out the contribution and wrote the case against.
- The founder sent the review time, hourly rate and fees as an answer to questions for the accountant. The text reads like general advice and calls itself an estimate, so the AI labelled those numbers `guessed`.

## Checks

- Tests written first and run against an empty model: 9 of 9 failed. That commit is `step-13: spec and failing tests for the cost model`.
- With the model built: 9 of 9 pass, and the type check is clean.
- 2026-12-28: a tenth test, for the Pakistan case, failed before the code and passes now: 10 of 10, and the type check is clean.
- A month costs PKR 2,616, of which 1,875 is the review. At PKR 6,000 that leaves 3,384.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness of the code | 9 | 10 of 10 tests, one of them worked out by hand |
| Correctness of the price | 6 | What owners pay comes from five talks; every cost is still a guess |
| Honesty | 9.5 | A quoted number without an interview ID is refused by the code |

## Open, and only the founder can do it

- [x] At least five interviews, then set the price from what they pay
- [ ] Ask the accountant how long one review takes and what an hour costs: an estimate has come, its source is open
- [x] Beside the shop's accountant, or instead of them? Beside
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-28, as the founder reports. Domains of misses: none
- [x] What you would do differently

## What I would do differently

I would try to improve it further, and have no guesses in it.

The AI's own point: ask in the interviews what part of the accountant's pay is for tax.

## Reflection

- What I learned: a price is anchored to what the buyer spends today, not to cost plus a margin, and a price per result should match how the customer understands it.
- What was hard and how I got past it: guessing the review time and the accountant's fee, because before a pilot it is only an estimate. So I gave a range and asked to measure the first three closes.
- What I will learn next on my own: see the real review time and the accountant's real invoice for the first three pilot closes and update the cost model, and test a simple version with a cash book and bank book for shops on the fixed tax.
