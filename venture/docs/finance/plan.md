# The plan: three scenarios, runway and earning routes

Written with my AI on 22 Dec 2026. Every assumption is labelled **assumed** (a number I set, with
its source named) or **estimated** (worked out from other numbers). Nothing here is measured yet.
The model is `venture/product/src/reports/financial-model.ts`; the founder's rows are marked.

## 1. The assumptions (the founder replaces each one)

| Assumption | Value used here | Label | Where it comes from |
| --- | ---: | --- | --- |
| Price per shop per month | PKR 2,500 | **assumed** (a hypothesis) | `first-price.md` |
| Exchange rate | 280 PKR/USD | **assumed** | `first-price.md` |
| Direct cost per shop-month | $5.2075 | **estimated** | `unit-economics.md` |
| Contribution per shop-month | $3.7211 | **estimated** | price minus cost |
| Monthly churn | 5% | **assumed** | no customer has stayed a month yet |
| New shops a month: slow / expected / fast | 1 / 3 / 8 | **assumed** | my scenario choices |
| Fixed cost a month | $50 | **assumed** | tools, AI Gateway, Neon, hosting; no bill downloaded |
| Founder's pay a month | $0 | **assumed** while bootstrapping | _the founder decides_ |
| Opening cash | _the founder fills this in_ | - | not in the repo (it is private) |

## 2. Break-even

Break-even shops = fixed cost / contribution per shop = 50 / 3.7211 = 13.44, rounded up to **14
shops**. The code refuses to return Infinity or NaN: with zero contribution it returns `null`, and
with zero fixed costs it returns 0 (tests: "$9,000 / $6 = 1,500 jobs", "returns null when one unit
contributes nothing or less").

## 3. The three scenarios

Months to break-even, from the assumptions above (joins at the end of each month, 5% churn):

| Scenario | Joins a month | Shops at month 12 | Break-even month | Steady state |
| --- | ---: | ---: | ---: | ---: |
| Slow | 1 | about 9 | **not inside 12 months** (about month 24) | 20 shops |
| Expected | 3 | about 29 | **month 6** | 60 shops |
| Fast | 8 | about 73 | **month 2** | 160 shops |

Steady state = joins / churn (for example 3 / 0.05 = 60 shops). The table says what the arithmetic
says; it does not say the joins will happen. Slow is a real possibility: with 1 join a month the
company does not cover its fixed cost inside a year.

## 4. Runway

Runway (months) = cash / monthly net burn, floored to whole months. The code returns `null` when
there is no burn (a profit or zero), never Infinity (test: "$120,000 / $15,000 = 8 months").

With opening cash C, month-end cash is C plus each month's contribution minus the fixed cost:

| Shops | Contribution - fixed cost | What it means |
| ---: | ---: | --- |
| 0 | -$50 | every month without customers costs $50 |
| 14 | about $0.05 | break-even |
| 60 | about $173 | the expected scenario at steady state |

**Runway with no customers = C / 50.** If C were $600 (an illustration, not the founder's cash), that
is 12 months with zero shops. The founder's real cash, savings and pay decide this line, and it is
deliberately not written in the repo.

## 5. The three earning routes and when each pays

| Route | What it is | When it pays | Status |
| --- | --- | --- | --- |
| **Recurring** | The monthly close, per shop | From the first closed month, every month | The core; price is a hypothesis |
| **Services** | Onboarding: setting up the chart, importing opening balances, training the owner | At signing, once | Not priced yet; a founder decision |
| **Training / enablement** | Teaching owners or accountants to use the reviewed close | Later, once there is something proven to teach | Not priced; not started |

Order matters: recurring pays for the review; services pay for the labour before the first close;
training only makes sense after a repeatable close exists.

## 6. Bootstrapping or raising

**Bootstrapping (the default in the repo today):** the fixed cost is small ($50 assumed), the
break-even is 14 shops, and the founder's time is the real investment. It is slow (slow scenario:
no break-even in a year) and it keeps every decision local.

**Raising:** it buys speed - an expert on retainer, more review capacity, a paid channel test - and
it costs ownership (see `raising.md`) and a board's expectations.

What would change the decision: a measured CAC and payback that make the money go further than
the dilution costs; a signed pilot with a date that needs capacity now; or a break-even month
already inside the runway, which makes raising unnecessary.

**FOUNDER DECIDES.** This document does not decide it, and the decision-log row is the founder's.
