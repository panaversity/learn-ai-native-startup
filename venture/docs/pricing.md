# Pricing

**Decided by the founder on 2027-01-01, before the co-founder argued:** a shop pays for **each signed month**, PKR 5,000, **with no free time**, by **bank transfer** for the first shops. New work stops 14 days after a payment is late. The reasons are in the decision log.

**Not in the product yet.** It still has the default below: dollars, three sizes, 60 free days and Stripe. Two things must be settled first:

1. **When is the money due?** The contract of success says at the start. Paying for a signed month says after the signature. Both can't be true.
2. **What about a month that isn't signed because the shop didn't answer?** We did the work, and our accountant wants to be paid.

## The default that is built

**By use: a shop pays for a month when its accountant has signed it.** The price follows the number of bank lines, because they decide how long checking takes.

| Bank lines in the month | Price | Leaves, at a guessed cost of $42.68 |
| --- | --- | --- |
| up to 200 | $150 | 72% |
| 201 to 600 | $250 | not known: more lines, more checking |
| more than 600 | $400 | not known |

All three are placeholders. The floor from `unit-economics.md` is $85 at 50% and $142 at 70%. Nobody has said what they would pay.

## Four ways to charge

One made-up shop: an owner and an accountant, 180 lines, six months. In one of them nothing was signed.

| Plan | Example | Six months | What speaks for it | What speaks against it |
| --- | --- | --- | --- | --- |
| By seat | $50 a person | $600 | Easy to understand | Two people whatever the work. It punishes inviting the accountant, and we need them |
| By organization | $150 a month | $900 | One number, easy to plan | They pay for the month in which we delivered nothing |
| By subscription, with a limit | $150 for up to 200 lines, more above | $900 | Money comes evenly | The same, and people argue about the limit |
| **By use: a signed month** | $150 a signed month | $750 | They pay for what they wanted, and our interest is theirs | A slow owner means no money that month, though we worked. A shop could leave months unsigned |

**The hardest question about the default:** you have the cost of a month when the work is done, and the money only when a person signs. What do you do with a shop that never answers?

## Limits, and what happens at each

| Limit | What happens |
| --- | --- |
| Free time: 60 days after the shop was opened | One message to the owner. No new work starts |
| A payment failed | New work goes on for 14 days, and the page says so |
| No plan, or it ended | **Reading, answering, signing and exporting stay open.** A month that has begun is finished. New months, expenses, imports and messages to the worker don't start |
| A month with more lines | The next price, shown beside the month before they pay |
| Messages in a month | A cap that exists already, against runaway cost |

Months signed before the plan began are free.

**Why reading stays open:** the books are the shop's. Holding them would be holding a customer by force.

## Disputes

The owner says on `/billing` what was wrong. A month that isn't charged yet then waits. A person here decides, with `npm run disputes`, and the owner reads the answer. If the owner is right, the month isn't charged or its money comes back on the next invoice, and our own quality numbers count that month as corrected.

An accountant's signature isn't the end of the talk. Somebody can sign and see the mistake a week later.
