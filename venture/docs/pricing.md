# Pricing

Draft, 21 Dec 2026. This page lays out the options and their trade-offs. **It does not
choose one:** the pricing model is the founder's decision, recorded in
`venture/docs/decision-log.md` before any code or document assumes it.

Every number below comes from `venture/docs/first-price.md` or `venture/docs/unit-economics.md`.
None is a pilot measurement: there is no pilot month yet.

## The numbers this page may use

| Number | Value | Source and label |
| --- | ---: | --- |
| Direct cost, one shop-month | $5.2075 | `unit-economics.md` section 2; **estimated** (review is 96% of it) |
| Price hypothesis, one shop-month | PKR 2,500 (~$8.93 at 280 PKR/USD) | `first-price.md`; the founder's **hypothesis**, not tested |
| Contribution I at PKR 2,500 | $3.7211 | `first-price.md`; estimated (price hypothesis x cost model) |
| Margin at PKR 2,500 | 41.7% | `unit-economics.md` section 2; estimated |
| 50% margin floor | $10.42 (PKR 2,916.20) | `unit-economics.md` section 4; computed from the estimated cost |
| 70% margin floor | $17.36 (PKR 4,860.34) | `unit-economics.md` section 4; computed from the estimated cost |
| What owners said they pay today | PKR 12,000 / PKR 15,000 a month | `first-price.md`; **quoted** from three interviews |
| Contribution at the quoted anchors | $37.65 / $48.36 | `first-price.md` scenario table; arithmetic on the same cost model |

The cash cost is in USD while the price hypothesis is in PKR: the 280 PKR/USD rate is an
**assumption** (`unit-economics.md`), not a measured rate.

## The four shapes, for one shop

The step names four shapes. For each: what a unit would be, what it would have charged one
shop last month, and the trade-offs. "Last month" is the paper shop-month above, because no
pilot has run.

### By seat

- **Unit:** one person with access, per month.
- **What it would charge:** one owner seat at the hypothesis price is PKR 2,500 ($8.93).
  A reviewer seat too would be 2 x PKR 2,500 = PKR 5,000 (arithmetic, not a decision).
- **For:** the price grows with the people who use it; easy to explain; the buyer sees what
  they are buying.
- **Against:** the owner's accountant may need a seat for little extra work; a company with
  many viewers pays more for no more closes; it can discourage sharing access.

### By organization

- **Unit:** one company, per month (however many shops or people).
- **What it would charge:** at the hypothesis price per shop, a one-shop company PKR 2,500
  ($8.93), a three-shop company PKR 7,500 (~$26.79; cost 3 x $5.2075 = $15.6225, contribution
  ~$11.17 - arithmetic, all inputs from the table).
- **For:** one number to sell and to buy; predictable for a multi-shop owner; simple to invoice.
- **Against:** it does not follow the work (a three-shop company costs more to serve but
  may pay the same if the price is flat); a big customer is undercharged unless the tiers
  are set carefully.

### By subscription

- **Unit:** a plan, per month, with included work and a limit.
- **What it would charge:** PKR 2,500 a month at the hypothesis, $8.93, contribution $3.7211.
  The quoted anchors (PKR 12,000 and PKR 15,000) show what owners already pay for comparable
  work; whether to move the price toward them is the founder's open decision in `first-price.md`.
- **For:** predictable for both sides; the easiest to put on an order form; the limit caps
  the cost of a heavy customer.
- **Against:** it does not follow the actual work; a light customer overpays and a heavy
  one needs overage; the included work must be counted anyway (which the meter now does).

### By use (per accepted result)

- **Unit:** one accepted result (for example one closed month), reported with an idempotency key.
- **What it would charge:** if one closed month is one accepted result, PKR 2,500 ($8.93)
  per close at the hypothesis - **below the 50% floor of $10.42** (the floor is from
  `unit-economics.md`; one close = one result is an assumption, not a measurement).
- **For:** it tracks delivered, accepted work; a rejected month is free; it survives a
  customer who grows.
- **Against:** the customer cannot predict the bill; disputes matter more; it needs a meter,
  a limit and a payment check on every call (now built in `venture/product/src/payments/`).

## Limits, whatever the shape

The code already expresses these as configuration (`src/payments/pricing.ts`): included
units per period, a unit price after them, and overage on or off. What happens at a limit,
from the paid check (`src/payments/paid-check.ts`):

| Situation | Read the books | Start new work | What the customer sees |
| --- | --- | --- | --- |
| Trial, before its end | yes | yes | nothing |
| Trial ended | yes | no | choose a plan |
| Active, paid period running, within the limit | yes | yes | nothing |
| Active, paid period ended | yes | no | renew |
| Active, limit reached, overage off | yes | no | a plan with more included work |
| Past due | yes | no | update the payment method |
| Canceled | yes | no | choose a plan |

Reading is always allowed: the books are the customer's own records.

## The decision (founder to fill)

| Field | Answer |
| --- | --- |
| Pricing model (seat / organization / subscription / use) | Subscription |
| Unit name | Shop-month (one shop, one month) |
| Price per unit | PKR 2,500 |
| Included units per period | One closed month per shop |
| Overage allowed (yes / no) | No |
| Why (the founder's own reason) | One simple monthly number for one shop; it is the price already tested on paper, and the quoted anchors show room above it |
| Decision-log row | 2026-12-22 |

Decided 22 Dec 2026 by the founder. The price stays a hypothesis until a pilot; the billing record lives in Neon (a billing table added by migration) and the deployment supplies `paidCheck`.
