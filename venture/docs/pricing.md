# Pricing

**The founder's plan, decided on 2027-01-01.** The reasons are in the [decision log](decision-log.md). It is built: `product/src/billing/`.

| What | Price | When |
| --- | --- | --- |
| A month that the accountant signed | **PKR 5,000** | billed after the signature |
| A month that nobody can sign, because its bills never came | **PKR 2,500** | billed when a person here decides it. The other PKR 2,500 only if the month is signed later |
| A month that the accountant sent back | nothing | |
| A mistake of ours in a signed month | **PKR 500 off for each one**, up to the whole price | when a person here has looked at the dispute |
| Free time | none | |

By bank transfer for the first shops, and by card later. The number of bank lines doesn't change the price. After six months it is PKR 6,000 (`first-price.md`): that change isn't built, and no shop is near it.

## What it leaves

At PKR 740 for the model and runtime (guessed) and PKR 1,500 an hour for the accountant. All of it is from `unit-economics.md`.

| Month | We get | It costs us | Left |
| --- | --- | --- | --- |
| Signed, after 40 minutes of checking | 5,000 | 1,740 | 3,260 |
| Not signed, no checking | 2,500 | 740 | 1,760 |
| Sent back, after 40 minutes | 0 | 1,740 | -1,740 |

Not in it: our own hours, and the cost of winning the shop.

## The case against it, from the co-founder

1. **We pay first, for a long time.** January is signed at the start of February and may be paid 14 days later. That is about seven weeks of our cost before the first rupee. With five shops, PKR 8,700 is out each month.
2. **A late payer can have a second month done.** New work goes on for 14 days after the bill.
3. **"The bills never came" can start a quarrel.** The shop may say that it sent them. So half is billed only by a person, with the reason in words, and only if the month never reached the accountant. We need the reminders we sent as proof.
4. **One price for every size.** A shop with 600 lines costs more checking and pays the same. We don't know how much more.

5. **PKR 500 a mistake can end in counting.** Is one wrong supplier on three payments one mistake or three? We have no rule yet. And four small mistakes cost us PKR 2,000 of the 3,260 that is left.

## Four ways to charge

The comparison from 2026-12-25, in dollars and with the old placeholder of $150. One made-up shop: an owner and an accountant, 180 lines, six months. In one of them nothing was signed.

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
| No agreement yet | A person can look around. No new work starts |
| A bill isn't paid | New work goes on for 14 days after the bill, and the page says so |
| A payment failed | New work goes on for 14 days, and the page says so |
| No plan, or it ended | **Reading, answering, signing and exporting stay open.** A month that has begun is finished. New months, expenses, imports and messages to the worker don't start |
| Messages in a month | A cap that exists already, against runaway cost |

Months signed before the plan began are free.

**Why reading stays open:** the books are the shop's. Holding them would be holding a customer by force.

## Disputes

The owner says on `/billing` what was wrong. A month that isn't paid yet then waits, and stops nothing. A person here decides, with `npm run disputes`, and the owner reads the answer. If the owner is right, PKR 500 comes off for each mistake, and what was already paid comes back. A half that was billed though the bills had come is taken off whole. In each case and our own quality numbers count that month as corrected.

An accountant's signature isn't the end of the talk. Somebody can sign and see the mistake a week later.
