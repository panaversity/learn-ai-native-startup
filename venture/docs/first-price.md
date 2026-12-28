# First price

**PKR 6,000 a month for one shop, closed and checked. PKR 5,000 for the first six months.** The founder set it on 2026-12-28, before the co-founder argued. Tax filing isn't included. Nobody has been asked to pay it yet, so don't quote it to anyone before the pilots.

## What owners pay today

Quoted by the owners in five talks, from the founder's notes:

| Interview | Shop | A month, in PKR | What it buys |
| --- | --- | --- | --- |
| [INT-07](../evidence/interviews/INT-07.md) | General store | 4,000 | A monthly look, for tax. A son does the entries |
| [INT-08](../evidence/interviews/INT-08.md) | Medical store, two shops | 10,000 | Money matters and tax returns |
| [INT-10](../evidence/interviews/INT-10.md) | Mart | 15,000 | Everything |
| [INT-11](../evidence/interviews/INT-11.md) | Medical store | 20,000 | Books, tax and other work |
| [INT-12](../evidence/interviews/INT-12.md) | Dairy, two shops | 12,000 | Books of both shops and tax |

The middle one is 12,000. **The founder's reasoning:** a price below what the accountant's full package costs is easy to compare, and we don't file tax. The floor is PKR 4,000.

## One job: one shop's month

Run `node report.ts 6000` in `venture/toolkit/cost-model/` (Node 24). Rupees at 276.15 to the dollar, the [State Bank's rate of 22 December 2026](https://www.sbp.org.pk/assets/document/mark-to-market-revaluation-exchange-rate-22-december-2026.pdf).

| Part | Cost, PKR | Label |
| --- | --- | --- |
| Model calls: sort 200 lines, explain 20 exceptions, 8 questions, 1 summary | 189 | guessed; model prices read from a price list, not the provider's page |
| Runtime | 552 | guessed |
| Review: 45 minutes at PKR 2,500 an hour | 1,875 | guessed: an estimate the founder sent, not yet confirmed as the accountant's own |
| **Total** | **2,616** | |

**Contribution I, one shop, one month:** 6,000 − 2,616 = **PKR 3,384** (56%). At the first price of 5,000 it is 2,384, and 1,759 while a review still takes an hour. It leaves out finding customers, support, payment fees and our own time.

The founder's own sum gave about 4,900 (82%): 30 minutes at PKR 2,000, and 50 to 100 for model and runtime. This page uses the careful end of the same ranges, and a higher guess for runtime.

## If one guess is wrong

| Input | Contribution at half | Contribution at double |
| --- | --- | --- |
| Price | 384 | 9,384 |
| Review minutes | 4,322 | 1,509 |
| Reviewer's hourly cost | 4,322 | 1,509 |
| Runtime | 3,660 | 2,832 |
| All token counts | 3,478 | 3,196 |

## The line that matters most

**Price** moves the contribution most. Among the costs it is **review time**.

- **Test the review time:** time an accountant on the first three closes.
- **Test the price:** ask an owner, "The money that didn't agree last month: what was it, and what did you do or pay to find it?" Then ask the first pilots to pay.

## The case against this price

1. **Together or instead?** The founder's choice on 2026-12-28: **beside the accountant**, who keeps the tax work, while we catch missing bills and money that doesn't agree. This is what it has to overcome. In at least four of the five talks the money also buys tax work, and we don't do tax. An owner who keeps the accountant for tax pays us **on top**: the dairy would go from 12,000 to 18,000. So the comparison is no longer the accountant's package. It is the money that goes missing, PKR 3,000 to 15,000 in four talks, and nobody knows yet how much of that we would find.
2. **It is more than the smallest shop pays now.** INT-07 pays 4,000.
3. **A retainer would eat the margin at the start.** The estimate allows PKR 1,500 to 2,500 a close, *or* a retainer of 5,000 to 8,000 for three to five shops. With one shop, a retainer of 5,000 takes the whole first price. Pay per close until there are at least four shops.

## The fixed tax

The founder's answer: a shop on the fixed tax must still keep simple records of sales, purchases, expenses, cash and bank. A web search on 2026-12-28 agreed in part: press summaries say that a trader who fails to maintain accounts can lose the scheme. Which books the rules name wasn't confirmed from the official text.

## Replace the guesses

| Input | Where the real number comes from |
| --- | --- |
| Review minutes and hourly cost | The accountant's own answer, then the first three closes |
| Lines and exceptions a month | The accountant, and the first pilots |
| Tokens | The step 6 eval, once it runs on a real model |
| Runtime | The bill, once the product runs |

## After step 17: the offer became smaller

The first slice is now missing bills only (2026-12-28), and this page was priced for a whole month. Our accountant looks only at doubtful or large bills, so the review should take less than 45 minutes: at PKR 2,500 an hour, 15 minutes would cost 625, not 1,875. That is a guess. The price stays as it is until the first service month has measured the minutes, and an owner has heard the smaller offer.
