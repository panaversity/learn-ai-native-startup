# The plan for twelve months

**Every number is assumed.** There is no customer, no bill and no timed review. Made by `npm run finance` on 2026-12-25. The cash of $6,000 is only an example: this repo is public, so the founder gives their own on the command line, `npm run finance -- --cash …`.

## Three scenarios

| | Slow | Expected | Fast |
| --- | --- | --- | --- |
| Shops at the end | 2.4 | 18.1 | 53.0 |
| Services, the year | 1,200 | 6,198 | 18,860 |
| Recurring, the year | 1,932 | 12,390 | 38,098 |
| Training, the year | 0 | 750 | 2,400 |
| One shop leaves a month | 102.07 | 102.07 | 102.07 |
| Fixed costs a month | 960 | 960 | 960 |
| **Break-even, in shops** | 10 | 10 | 10 |
| Break-even if the founder isn't paid | 2 | 2 | 2 |
| Lowest cash in the year | -5,673 | 636 | 3,071 |
| **Runway** | **4 months** | no end: the last month earned | no end: the last month earned |
| Shops we had no accountant for | 0 | 0 | 0 |

- **Slow:** a shop a quarter. **The money is gone in month five.**
- **Expected:** thin. Cash falls to about $640 in month six before it rises. One bad month breaks it.
- **Fast:** needs two firms that bring their shops, and **two more accountants** within the year. We have none.

### Cash at the end of each month

| Month | Slow | Expected | Fast |
| --- | --- | --- | --- |
| 1 | 3,540 | 3,540 | 3,540 |
| 2 | 2,580 | 2,580 | 3,205 |
| 3 | 1,620 | 1,883 | 3,071 |
| 4 | 660 | 1,284 | 3,445 |
| 5 | -187 | 782 | 4,674 |
| 6 | -1,051 | 636 | 6,601 |
| 7 | -1,921 | 679 | 9,008 |
| 8 | -2,684 | 1,030 | 12,196 |
| 9 | -3,468 | 1,560 | 15,944 |
| 10 | -4,263 | 2,358 | 20,633 |
| 11 | -4,955 | 3,197 | 25,433 |
| 12 | -5,673 | 4,073 | 30,340 |

## What everything rests on

| | One shop leaves | Break-even | Shops at the end | Lowest cash | Runway |
| --- | --- | --- | --- | --- | --- |
| As expected | 102.07 | 10 | 18.1 | 636 | no end: the last month earned |
| **Checking takes 3 hours, not one** | 22.07 | 44 | 6.7 | -6,318 | **4 months** |
| Shops pay $100 | 53.82 | 18 | 18.1 | -218 | **6 months** |
| Half as many shops come | 102.07 | 10 | 9.0 | -1,475 | **5 months** |
| The first shop comes three months later | 102.07 | 10 | 10.2 | -2,244 | **4 months** |
| The founder works full time, for $3,200 | 102.07 | 33 | 18.1 | -24,727 | **1 months** |

**The minutes of checking.** At three hours a month a shop leaves $22, not $102, and one accountant can serve only six shops. Then no number of customers saves the plan. **Nobody has timed one month.** That test costs an hour and decides more than any other.

## The three routes, and when each pays

| Route | What it is for us | First money, *expected* | Share of the year's income |
| --- | --- | --- | --- |
| **Services** | Bringing a new shop's old months up to date, $200 each | month 3, with the first shop | 32% |
| **Recurring** | A signed month, $150 | month 3, then each month | 64% |
| **Training** | Teaching a firm's people, $300 | month 8, once eight shops run | 4% |

Services help early, and use up the same accountant's hours that monthly closes need later. Training is small, and should stay small until somebody asks.

## Own money, or an investor's?

| | For | Against |
| --- | --- | --- |
| **Our own way** | Break-even is ten shops, two if the founder takes nothing. Nobody hurries us past the accountant's checks | Slow. One long illness ends it |
| **Raise** | A year of full time | Nothing to show: no customer. The money would buy what we can test for free. Details: `raising.md` |

**The co-founder's advice:** our own way, until ten shops pay and a review was timed. It is the founder's decision.

**What would change it:** firms that ask faster than we can find accountants, with paid months to prove it.

**My decision:** *[founder]*

## What to do with this

1. Time one review. Put the minutes into `toolkit/cost-model/model.ts`.
2. Give your own cash and your own pay. **If the slow line ends before you could find other work, set the date now on which you stop.**
3. Each first Monday of a month, replace an assumption with a measured number and change its label.

## All the assumptions

| | Value | Known by | Why |
| --- | --- | --- | --- |
| price | 150 | assumed | The placeholder in our plans. Nobody was asked |
| directCost | 42.68 | assumed | Step 13's cost model. Nearly all of it is an hour of checking that nobody timed |
| paymentFee | 0.035 | assumed | What card payments often cost. Not looked up for a country |
| newShops | 0 0 1 1 1 2 2 2 2 3 3 3 | assumed | The first pilots pay from month 3. No channel is proven |
| lostPerMonth | 0.03 | assumed | One shop in 33 leaves each month |
| costToWin | 100 | assumed | Money only, such as a fee or a journey. Our hours are in the founder's pay |
| catchUpMonths | 2 | assumed | A new shop has two old months open |
| catchUpPrice | 200 | assumed | Dearer than a normal month, since papers are missing |
| catchUpCost | 62.68 | assumed | The same work, with 90 minutes of checking |
| trainingFrom | 8 | assumed | Shops before we have something to teach from |
| trainingPerMonth | 0.5 | assumed | One every second month |
| trainingPrice | 300 | assumed | Half a day for a small firm |
| trainingCost | 40 | assumed | An hour of the accountant |
| founder | 800 | assumed | Ten hours a week at $20. Unpaid today, and never free |
| platform | 40 | assumed | rates.json: hosting that costs the same for one shop and for twenty |
| tools | 120 | assumed | AI subscription, mail, domain, bookkeeping of our own |
| once | 1500 | assumed | A lawyer for terms, and registering the company |
| cash | 6000 | assumed | A round number to show the sum. Give your own with --cash |
| reviewHours | 1 | assumed | Step 13's cost model |
| catchUpHours | 1.5 | assumed | As above |
| expertHours | 20 | assumed | One accountant beside other work: market.md |
