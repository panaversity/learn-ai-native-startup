# Unit economics

**Customers this rests on: zero.** No shop has used CloseBook or paid for it. So there is no pilot month to report, and every number below is a guess or our own test. What is real is the machine that will count: `product/reports/contribution.ts`.

## One shop, one month

Costs come from the cost model of step 13. The price is a placeholder, in `pricing.md`.

| | US dollars | How sure |
| --- | --- | --- |
| Revenue: one signed month, up to 200 bank lines | 150.00 | guessed |
| Model calls | -0.68 | guessed tokens, prices from a price list |
| Runtime, the privacy filter's container with it | -2.00 | guessed |
| Checking: 60 minutes at $40 an hour | -40.00 | guessed |
| **Contribution I** | **107.32** | 72% of the price |

Contribution II takes off keeping the workers in order and the platform: $25 a month for all shops together, guessed. The container is billed for everyone too, so with one shop it costs $15, not a share of it. **One shop alone: about 107 - 13 - 25 = $69.**

Not in it, and it should be: the payment company's fee, support, and our own hours.

## The same at the pilot's price, PKR 5,000

The offer of step 26, at PKR 276.15 to the dollar. Model and runtime: PKR 740, the guesses above. **PKR 2,000 an hour for the accountant is the AI's guess too: nobody was asked.** Payment fees, shared bills and our own hours aren't in it.

| Checking takes | Accountant, PKR | Contribution I, PKR | Of the price |
| --- | --- | --- | --- |
| 30 minutes | 1,000 | 3,260 | 65% |
| 39 minutes | 1,300 | 2,960 | 59% |
| 60 minutes | 2,000 | 2,260 | 45% |
| 90 minutes | 3,000 | 1,260 | 25% |
| 120 minutes | 4,000 | 260 | 5% |
| 180 minutes | 6,000 | -1,740 | -35% |

Nothing is left at about 128 minutes. Half the price is left at 53 minutes, and 70% at 23.

## The biggest line

**The accountant's checking: 94% of the direct cost.** The model is less than 2%. So:

- A cheaper model saves cents. Ten minutes less checking saves $6.67.
- What makes checking shorter: fewer lines without an answer, evidence beside each entry, and rules the expert approved. That is the work to do.
- **Who pays the accountant?** If the shop's own accountant checks, and the shop pays them already, this line isn't ours and Contribution I is about $147. If we bring the accountant, it is. *The founder decided on 2026-12-31: for the first five shops we pay, and measure.*

## If one number is wrong

`npm run sensitivity`, at $150:

| Case | Cost | Contribution I | Of the price |
| --- | --- | --- | --- |
| As we guess it | 42.68 | 107.32 | 72% |
| Checking takes 30 minutes | 22.68 | 127.32 | 85% |
| **Checking takes 3 hours** | 122.68 | 27.32 | **18%** |
| Reviewer costs twice as much an hour | 82.68 | 67.32 | 45% |
| Every call on the larger model | 43.88 | 106.12 | 71% |
| Four times the context in every call | 43.62 | 106.38 | 71% |
| Runtime costs five times as much | 50.68 | 99.32 | 66% |

**The number to trust least:** 60 minutes. Nobody has timed an accountant on one of our months.

## The price floor

Lowest price = cost / (1 - margin).

| Margin of Contribution I | Sum | Lowest price |
| --- | --- | --- |
| 50% | 42.68 / 0.5 | **$85.37** |
| 70% | 42.68 / 0.3 | **$142.28** |

If checking takes three hours, 70% needs $408.95. Then the product isn't ready to be sold at $150.

## CAC, LTV and payback

There are no outreach records and no pilots, so **there is no measured CAC, LTV or payback yet.**

**The founder's guess, 2026-12-31:** 5 hours to win one shop, at PKR 3,000 an hour, so a CAC of **PKR 15,000**: three months of the whole price.

| At PKR 5,000 a month | Contribution I, PKR | Payback |
| --- | --- | --- |
| Checking takes 30 minutes | 3,260 | 4.6 months |
| Checking takes an hour | 2,260 | 6.6 months |
| An hour, and Contribution I is 30% worse | 1,582 | 9.5 months |

It counts only the hours for shops that say yes. In the plan for the pilot 2 of 5 do, so if each talk takes 5 hours, a shop costs 12.5 hours or PKR 37,500. Then payback at an hour of checking is 16.6 months. LTV stays open: nobody knows how long a shop stays.

This is how each will be worked out from records, with an example that is made up:

| Number | Sum | Made-up example |
| --- | --- | --- |
| CAC: what a customer cost to win | (founder's hours × their hourly cost + money spent) / shops that began to pay | (30 h × $20 + $0) / 2 = $300 |
| Payback | CAC / Contribution I a month | 300 / 107.32 = 2.8 months |
| LTV | Contribution I a month / share of shops lost each month | 107.32 / 0.05 = $2,146 |

- Count **all** hours of outreach, also those with shops that said no. The founder's time isn't free.
- With two shops, one that leaves changes "lost each month" from 0% to 50%. An LTV from fewer than about twenty shops over a few months is a wish.
- If Contribution I is 30% worse ($75.12), payback in the example is 4.0 months.

## The bills

No bill has come: nothing is deployed. When one comes, type the totals and never commit the bill:

```bash
npm run contribution -- --month 2026-11 --billed-model 3.10 --billed-runtime 9 --billed-filter 14 --billed-platform 25
```

It marks every line that is more than five percent away, and says where to look first. Then put the billed amounts in `product/reports/rates.json` and change their label to `billed`.

**What rows can't see:** shops that don't count, measured runs and tests, taxes, and a bill whose month begins on another day.

## Rehearsal, 2026-12-25

The statement ran on the 50 made-up shops of step 35's load test. It counted no revenue (free time), $0 for models (matching uses none), and all of the runtime and platform bills. It also said what makes it too low: 29 months were checked and nobody wrote down the minutes. **That one matters: if the accountant leaves the field empty, our biggest cost is missing.**
