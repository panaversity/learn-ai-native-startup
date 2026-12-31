# Step 36: Know Your Numbers — Notes

**Done when:** a month's contribution comes out of rows and bills with one command, and I can say which number I trust least.

**Status on 2026-12-25:** the machine is built and tested. **The step asks for a real pilot month, and there is none:** no shop, no bill, no outreach records. `venture/docs/unit-economics.md` says so in its first line.

## What was done

- `venture/product/reports/contribution.ts`: per shop and per worker, Contribution I and II, from the `usage` and `charges` tables. The privacy filter's container is a line of its own. No shop's ID or name is printed.
- What rows can't know is in `reports/rates.json`, and each number says if it is guessed, billed or agreed.
- The bills: totals are typed in, compared, and a difference over 5% is marked. No bill is kept.
- `reports/sensitivity.ts`: the reviewer, the model mix, the context, runtime.
- The price floor: $85 at 50%, $142 at 70%, all from guesses.
- **Not read:** the book's lessons and Lab 37. The site can't be opened from the AI's computer.

## What surprised us

- The model is under 2% of the cost, and an hour of checking is 94%. Four times the context costs less than a dollar.
- With few shops the shared bills matter more than the jobs: a container for everyone costs one shop $15.
- In the rehearsal nobody had written down the checking minutes in 29 of 50 months. The report now says so, instead of counting them as free.

## Tenant isolation

It reads one shop at a time with the Worker's own login, under row-level security. Test: two shops with the same rows each get their own month, and no ID comes out.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The statement | 8 | Adds up by hand and by shop, and says what makes it too low |
| Reconciling | 5 | Works, and has never met a bill |
| The numbers themselves | 2 | Guesses |

## Open, and only the founder can do it

- [ ] After a real month: run it, put the bills beside it, explain what is over 5%
- [x] The accountant's fee: PKR 1,500 an hour, as they told the founder
- [x] One made-up month checked, with the founder sitting beside the accountant: at least about 40 minutes, as the founder reports on 2026-12-31. Most of it went into finding the bills and matching the entries. The next one with a clock
- [x] Decide who pays for the checking, 2026-12-31: we do, for the first five shops. Above 1.5 hours a month the price goes up, at 2 hours we stop
- [ ] CAC from your own hours of outreach. A guess is in: 5 hours at PKR 3,000
- [x] The number the founder trusts least: the accountant's minutes, and then the fee an hour. Both were guesses, and now come from the accountant
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports, without looking at the answers first. Domains of misses: none
- [x] What the founder would do differently: "First get the accountant's fee, and time the checking with a clock. Then build the contribution statement."

## Reflection

*As the founder sent it in Roman Urdu on 2026-12-31. Translated by the AI.*

- What I learned: sitting with the accountant, that they take PKR 1,500 an hour and the checking takes about 40 minutes. That leaves 65% of PKR 5,000. At 1.5 hours I have to raise the price, and at 2 hours I have to stop.
- What was hard and how I got past it: the difference between Contribution I and II, and that checking is the biggest cost. When I made the table for 40 minutes, 1.5 hours and 2 hours, I saw where the margin falls.
- What I will learn next on my own: to time the first real review with a clock, and to reconcile with the real bills (Cloudflare, Neon, AI), and explain a difference over 5%.
