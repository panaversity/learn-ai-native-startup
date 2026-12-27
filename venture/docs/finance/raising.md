# Raising: what the money would buy, the cap table, and when not to

Written with my AI on 22 Dec 2026. Every valuation, amount and pool here is an **assumption I set**
(subject to change), not a term sheet. Instruments and terms differ by country and change over time:
**a qualified adviser must check any real term sheet.** Nothing is signed in this step.

## 1. The milestone outside money would buy that my own revenue can't

At 14 shops the company covers its fixed cost (`plan.md`), but that pays for nothing extra. Outside
money would buy, in order:

1. **A qualified accountant on retainer**, so the review line is a real capability and not a plan
   (the review is 96% of the cost; her minutes and rate are the two unknown numbers).
2. **A measured close**: enough review capacity to time ten real closes and replace the guessed
   30 minutes and $10/h.
3. **A paid channel test** with a real CAC, instead of the unrun step 41 experiments.
4. **Twelve months of runway for one founder** at a modest pay, so the pilot can run a full year.

By when: within twelve months of the round, because the pilot and the month-cycle evidence take a
year of calendar time (`step-36` and `step-46` both wait on time, not work).

## 2. Cap table before and after one round

Starting: the founder owns 100%. Assumptions for round one:

| Assumption | Value | Label |
| --- | ---: | --- |
| Pre-money valuation | PKR 30,000,000 | **assumed** |
| Amount raised | PKR 6,000,000 | **assumed** |
| Option pool for future hires | 10% of the post-round company | **assumed** |

Post-money = 36,000,000. The new investor owns 6/36 = **16.67%**. The founder and the pool divide
the remaining 83.33%; topping the pool up to 10% leaves:

| Holder | Before | After round one |
| --- | ---: | ---: |
| Founder | 100% | **73.33%** |
| New investor | - | **16.67%** |
| Option pool | - | **10.00%** |

## 3. After two more rounds

Rounds two and three, each assumed, with no further pool top-up (so the pool dilutes like everyone
else):

| Round | Pre-money | Raised | Post-money | New investor's share |
| --- | ---: | ---: | ---: | ---: |
| Two | PKR 60,000,000 | PKR 15,000,000 | 75,000,000 | 20% |
| Three | PKR 120,000,000 | PKR 30,000,000 | 150,000,000 | 20% |

Each holder's share after every round (diluted by multiplication, never subtraction):

| Holder | After round 1 | After round 2 | After round 3 |
| --- | ---: | ---: | ---: |
| Founder | 73.33% | **58.67%** | **46.93%** |
| Round 1 investor | 16.67% | 13.33% | 10.67% |
| Round 2 investor | - | 20.00% | 16.00% |
| Round 3 investor | - | - | 20.00% |
| Option pool | 10.00% | 8.00% | 6.40% |
| **Total** | 100% | 100% | 100% |

The arithmetic is the one the code tests: 100% x 0.8 x 0.75 = 60%, never 100 - 20 - 25 = 55%
(`test/finance/financial-model.test.ts`, "dilutes by multiplication"). The founder keeps less than
half after three assumed rounds: that is the normal cost, and it is worth seeing before deciding.

## 4. The signs I should not raise

- **The model reaches break-even inside its runway** (`plan.md`): then the money is not needed for
  survival, only for speed - a different, weaker case.
- **The money would buy only a bigger bill**: more tools, more models, more infrastructure, without
  more review capacity or more customers.
- **The market cannot carry the return investors need**: if the serviceable market (step 10,
  section 3) is small at a realistic price, an investor's expected multiple is not there, and a
  loan or revenue is the honest money.
- **The valuation would force a future round I can't reach**: raising at a price that assumes more
  than the evidence supports sets up a down round.

## 5. What stays true whatever I decide

No personal details, no customer data and no real term sheet go in this repo. The founder's private
documents stay outside it. The numbers above are assumptions until a real offer exists, and a
qualified adviser checks that offer.
