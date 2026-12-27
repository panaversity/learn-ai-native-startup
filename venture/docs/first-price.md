# First price

Updated 20 Dec 2026. Every number is labelled **measured**, **quoted** or **guessed**.
Eleven real interviews exist (INT-01 to INT-11, founder-confirmed real 24 Dec 2026). Three gave a monthly amount they pay today (INT-03, INT-05, INT-10); INT-11 reported a one-time Rs 3,000 accountant payment (not monthly).

## The first price

**PKR 2,500 per shop per closed month** (about $8.93 at an assumed 280 PKR/USD) - the founder's
hypothesis, unchanged.

How it was set, honestly: the method is to anchor on what interviewees spend today. The anchor is
now **quoted**: INT-03 pays about **PKR 12,000 a month** for bookkeeping and accounts review,
INT-05 pays about **PKR 15,000 a month** for monthly accounting support, and INT-10 pays
**PKR 12,000 a month** for accounting. At 280 PKR/USD that is $42.86, $53.57 and $42.86 a month -
five to six times our price. Whether to move the price toward the
anchor is **the founder's decision**, not made here; the scenario at the quoted anchor is below.

## Scenario at the quoted anchor (not a decision)

| Monthly price | Source | Contribution I (after $5.2075 cost) |
| ---: | --- | ---: |
| PKR 2,500 ($8.93) | founder's hypothesis | $3.7211 |
| PKR 12,000 ($42.86) | INT-03 and INT-10, quoted | $37.65 |
| PKR 15,000 ($53.57) | INT-05, quoted | $48.36 |

The gap says two things at once: there is room above our price, and our price may be too low to be
believed. An owner paying 12,000 will ask why we charge 2,500 - a price that low can read as unserious.

## Cost of one month, one shop (from `npx tsx src/run.ts`)

| Line | Amount | Label | Note |
| --- | ---: | --- | --- |
| Model calls (4 kinds of work) | $0.2070 | tokens **guessed**, prices **quoted** | prices from the official pages, see src/prices.ts |
| Runtime | $0.0005 | **guessed** | 5 minutes at $0.0001 a minute, no measurement |
| Review (30 min at $10/h) | $5.0000 | **guessed** | the expert's review, no measurement, no quote; INT-03 said the whole close took 2-3 days, which is not a per-job review time |
| **Total** | **$5.2075** | | review is **96%** of it |

## Contribution I, one customer, one month

Revenue $8.9286 - cost $5.2075 = **$3.7211**, positive on paper.

## Sensitivity (each assumption by half and by double)

| Assumption | Factor | Cost | Contribution |
| --- | ---: | ---: | ---: |
| review minutes | x0.5 | $2.7075 | $6.2211 |
| review minutes | x2 | $10.2075 | **$-1.2789** |
| reviewer hourly cost | x0.5 | $2.7075 | $6.2211 |
| reviewer hourly cost | x2 | $10.2075 | **$-1.2789** |
| model tokens | x0.5 | $5.1040 | $3.8246 |
| model tokens | x2 | $5.4145 | $3.5141 |
| runtime minutes | x0.5 | $5.2073 | $3.7213 |
| runtime minutes | x2 | $5.2080 | $3.7206 |

## The line that matters most

**The review** (its minutes and the reviewer's hourly cost): it is 96% of the cost, and at double, the
contribution is negative. Model tokens move the contribution little; runtime barely at all.

The question to ask in the next interview: *"Last month, who checked the books, and how long did that
take them?"* Then: *"What did you pay for that?"* The answer replaces the two guessed review numbers.

## The outcome contract (draft, from my answer to the buyer, 20 Dec)

- **The result:** one month of books kept and closed for one shop - transactions categorized, receipts matched, bank lines reconciled, reports prepared.
- **How it is accepted:** the owner approves before anything is posted. Uncertain entries are flagged, never guessed.
- **The evidence:** the prepared package, the list of flagged exceptions, and the reviewer's notes.
- **Who answers for mistakes:** me. A verified mistake of the service is investigated, corrected and documented; compensation or legal liability only under written contractual terms and limits - and none are signed yet.
- **The margin:** Contribution I above, at my price.
- **Not yet true:** the accountant's review is promised but **no accountant has committed yet** (founders.md), so the promise is a plan, not a capability, until one signs.

## What would change the price

- Owners who spend far less than PKR 2,500 today (none of the monthly payers in the interviews so far: the three who named a monthly figure pay 12,000, 15,000 and 12,000 - INT-03, INT-05 and INT-10; INT-11 reported a one-time Rs 3,000 payment, not monthly).
- A quoted review cost much lower (or higher) than $10/hour.
- A measured review time from the prototype sessions (step 14).
- The founder's answer on whether to price near the anchor - the one decision this document leaves open.
