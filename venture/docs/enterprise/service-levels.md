# Service levels for a contract

**None can be promised in a contract today.** A service level needs measurements of the real service, and it hasn't run yet. What we have is a load test on one computer with made-up shops, and tests. The product's own targets: `../../product/docs/service-levels.md`.

| What a buyer wants promised | What our measurements say | May we promise it? |
| --- | --- | --- |
| Our part of a close takes under 15 minutes | 50 closes at once, none failed, all in under a minute of our own time, on one computer (`product/docs/load-report.md`) | **Not yet.** Good reason to expect it. Say it as an aim |
| Messages go out within 15 minutes | Queue and retries are tested. No real email was sent | **Not yet** |
| A close doesn't fail through our fault: 99% | No failure in 50 made-up closes. Fifty can't show 99% | **Not yet** |
| The service can be reached 99.9% of the time | Nothing. No outside look is set up | **No.** Don't write a number |
| Records come back within a set time after a disaster | A restore on one computer, with made-up data (`product/docs/restore-drill.md`) | **No** |
| First answer in an hour for an S1 | Nothing. One person | **No,** before two people share it |
| Books closed by the fifth working day | Most of that time is the owner and the accountant | **Never as ours alone** |

## What would change that

Three months of the real service, read each month with `npm run service-levels`, with at least a hundred closes for the 99%. Then set each promise **below** what was measured.

## If we miss one, once promises exist

*Proposals, for the founder and a lawyer:*

- We say so ourselves, in the month it happened, with the count and each miss.
- That shop's month is credited in part. The most a customer gets back is that month's price.
- A miss that comes from the customer's people, their provider or their system doesn't count, and we show why from the log.
- Two misses of the same promise in three months: the customer may leave at once, with their records.

## The words we use until then

> "We measure how long closes take and will show you the numbers each month. We don't have enough history to promise one."
