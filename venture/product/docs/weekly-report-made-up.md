# The weekly report on fifty made-up jobs

**Every number here is made up. It is no evidence about CloseBook, and it is never a target or a baseline for the pilot.** The real baseline starts with the first real shop, in step 26, in its own file.

Run on 2026-12-23 on a local Postgres 16, because the Neon project and its dev branch don't exist yet. `scripts/made-up-jobs.ts` holds the five shops, and `npm run report -- --made-up` printed what follows. I counted the numbers by hand from the shops before I ran it, and they agreed.

What to look at:

- 8 of the 50 jobs are closes. The rest are expenses told in a chat.
- "4 of 5 accepted" stands next to "6 not decided". Small expenses within the rule are recorded at once, so nobody looked at them. A rate without that second number would sound better than it is.
- The grocer signed after 26 days. That isn't activation, and it counts as lost for Day 30 too.
- The costs are the estimates of `cost-report.md`, not a bill.

## A busy week

### Report on shops that don't count: 2026-11-02 to 2026-11-08 (UTC)

| This week | |
| --- | --- |
| Active shops: a person there did something | 2 of 5 |
| Jobs started | 11, of which 2 closes of a month |
| Model cost | $0.1680 in all, $0.0153 per job |
| Model cost of 2026-11 so far, for the shop where it was highest | $0.1680 |
| **Verified autonomy rate**: accepted without a correction, of the jobs a person decided on | **4 of 5**, and 13 of 17 since the start |
| Jobs started that nobody has decided on. They aren't counted as accepted | 6 |
| Minutes the accountant spent on a month, the middle one | 30, told for 2 of 2 |

| Shops that opened in the week of | Shops | Activated | Day 7 | Day 30 | Day 60 |
| --- | --- | --- | --- | --- | --- |
| 2026-09-07 | 2 | 2 of 2 | 2 of 2 | too early | too early |
| 2026-09-14 | 2 | 0 of 2 | 1 of 2 | too early | too early |
| 2026-10-26 | 1 | too early | too early | too early | too early |

"Too early" means the window isn't over for any shop. The definitions are in `venture/docs/metrics.md`. Revenue and referral are kept by hand until step 37.

## Later, when most windows are over

### Report on shops that don't count: 2026-12-14 to 2026-12-20 (UTC)

| This week | |
| --- | --- |
| Active shops: a person there did something | 0 of 5 |
| Jobs started | 0, of which 0 closes of a month |
| Model cost | $0.0000 in all, none per job |
| Model cost of 2026-12 so far, for the shop where it was highest | $0.0000 |
| **Verified autonomy rate**: accepted without a correction, of the jobs a person decided on | **0 of 0**, and 13 of 17 since the start |
| Jobs started that nobody has decided on. They aren't counted as accepted | 0 |
| Minutes the accountant spent on a month, the middle one | nobody said, told for 0 of 0 |

| Shops that opened in the week of | Shops | Activated | Day 7 | Day 30 | Day 60 |
| --- | --- | --- | --- | --- | --- |
| 2026-09-07 | 2 | 2 of 2 | 2 of 2 | 2 of 2 | 1 of 2 |
| 2026-09-14 | 2 | 0 of 2 | 1 of 2 | 0 of 2 | 0 of 2 |
| 2026-10-26 | 1 | 1 of 1 | 1 of 1 | too early | too early |

"Too early" means the window isn't over for any shop. The definitions are in `venture/docs/metrics.md`. Revenue and referral are kept by hand until step 37.
