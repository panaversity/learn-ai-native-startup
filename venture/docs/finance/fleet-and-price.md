# Our workers, their price, and whether to rent

**Every number is assumed or estimated.** The book's lessons 37.6 and 37.7 can't be opened from where the AI works, so this follows the academy's own words and not their exact steps. *The founder reads both and corrects this page.*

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

**Rent would save about $30 a month in all, at any number of shops.** Moving would cost us weeks: *assumed 60 hours, $1,200*. That is paid back after 40 months. **So we stay, because of the move and not because our own is cheaper.**

A founder who starts today and has no such weeks behind them should look again: for them, renting wins by these numbers.

**What would change it:** more than eight hours a month on the harness for three months running, or a Pi upgrade that breaks stored conversations.

*Where the case is weakest:* both hour counts are the AI's guess. Write yours down for a month.
