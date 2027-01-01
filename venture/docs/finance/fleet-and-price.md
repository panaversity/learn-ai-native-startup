# Our workers, their price, and whether to rent

**Every number is assumed or estimated.** The method is that of the book's lessons 37.6 and 37.7, read on 2026-12-25.

## The fleet

| Worker | What it does | A month's direct cost for one shop | Known by |
| --- | --- | --- | --- |
| `bookkeeper` | Talks with people, reads receipts, prepares | about $0.56 for 40 expenses | estimated: `product/docs/cost-report.md` |
| `closer` | Runs the close, and asks | about $0.22 of model, $2 of runtime | estimated, guessed |
| The accountant | Checks and signs | **$40** | guessed: an hour at $40 |
| `triager`, `renewer` | Our own company's two | cents, for all shops together | guessed |

**Keeping them in order costs too:** hosting $40 and tools $120 a month, whoever buys. The founder's ten hours a week, at $20, are $800.

## The price

| | At 5 shops | At 10 | At 20 |
| --- | --- | --- | --- |
| Direct cost and payment fee for one | $47.93 | $47.93 | $47.93 |
| Its share of $960 fixed | $192.00 | $96.00 | $48.00 |
| **Full cost of one shop's month** | **$239.93** | **$143.93** | **$95.93** |
| At the placeholder price of $150 | a loss of $89.93 | $6.07 left | $54.07 left |

### The floor

*Floor = what one month costs us, divided by (1 − the margin we want).* Fixed costs come out of that margin, so it isn't profit.

| | One month costs | Floor at 50% | Floor at 70% |
| --- | --- | --- | --- |
| A settled shop, one hour of checking | $47.93 | $96 | $160 |
| A new shop, *assumed* two hours | $87.93 | $176 | $293 |

**$150 is above the first floor and below the second:** it leaves 68%. For a new shop it leaves 41%, so the first months pay little.

**The floor isn't the price.** That comes from what the work is worth to the shop: what it pays its accountant now, and what a late month costs. *We know neither. Interviews tell.*

**We sell the closed month, not the fleet.** The customer sees one price and one result. A price by worker would make them pay for our plumbing.

**What it tells us:** at $150 we need ten shops before the founder's time is paid. The price can't fall before the checking gets shorter.

## Build or rent

| | We run it ourselves (now) | Rented: Claude Managed Agents |
| --- | --- | --- |
| Model, for one shop's month | $0.68 | $0.68 |
| Runtime | part of our bill | 0.38 hours × $0.08 = $0.03 (`../foundation-memo.md`) |
| Our own hours on the harness | *assumed:* 2 a month at $20 = $40 for everybody | *assumed:* 0.5 a month = $10 |
| Still ours to run either way | sign-in, database, door, closes, screens | the same |
| Where conversations lie | our account | at Anthropic, until deleted |
| Models | any | Claude |

**On cost, owning never pays, at any number of shops.** It saves us about nothing for each shop and costs $30 a month more. So there is no break-even volume, however large.

The book says: rent first, and build when at least one of four things is true.

| Reason to build | For us today |
| --- | --- |
| Thousands of workers | **no.** None |
| Data that may not lie with the platform | **not known.** No shop or accountant was asked |
| Cheaper models for routine parts | **not shown.** The economy model was never scored |
| What the worker learns must be ours | **partly.** Rules and memory are in our own database either way |

**By the book's test we should have rented.** We built because the academy teaches the open stack, and to learn it.

**The co-founder's advice: stay for now.** Moving is *assumed* to take 60 hours, $1,200, paid back after 40 months. That is a reason not to move. It isn't a reason to have built.

**What would change it:** more than eight hours a month on the harness for three months running, a Pi upgrade that breaks stored conversations, or a second kind of worker. **That one starts rented.**

*Where the case is weakest:* both hour counts are the AI's guess. Write yours down for a month.
