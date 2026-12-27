# Unit economics

Draft, 21 Dec 2026, written with my AI from the records below. **Every number is labelled**
**measured**, **quoted**, **estimated** or **PENDING**, and no bill, customer, CAC or revenue
figure is invented. Where a number does not exist yet, the source it must come from is named.
The statement itself is built by `venture/product/src/reports/contribution.ts` (tests:
`npx vitest run test/reports`), which prints aggregate figures with no customer names.

## 1. The statement for the last pilot month

**PENDING - there is no pilot month yet.** No pilot has been signed (the pilot documents are
drafts), no production usage rows exist, and no provider bill for a customer month has been
downloaded. Nothing is written here from hope.

When the first pilot month runs, the statement is built from that month's `usage` rows and:

| Line | Source |
| --- | --- |
| Revenue per customer | The agreed fee in the contract of success (`Money`, PKR) |
| Model cost | `usage.costMicroUsd`, one row per model call |
| Runtime | The Cloudflare bill for Workers, Durable Objects, Workflows and Queues |
| Privacy filter Container | Its own line; **not measured** (it does not exist yet - see `venture/product/docs/privacy-filter-eval.md`) |
| Review | Review minutes in the usage rows x the reviewer's hourly cost |
| Contribution I | Revenue minus those direct costs |
| Worker and platform cost | Each worker's monthly cost and the shared platform (Neon, AI Gateway, observability) |
| Contribution II | Contribution I minus worker and platform cost |

Rules the code enforces: money is exact integer arithmetic (never a float), two currencies are
never summed without an explicit FX rate, the privacy line is never folded into runtime, and a
worker's revenue is an allocation of the customer's fee, labelled as such.

## 2. What is known now (one shop-month, on paper)

| Line | Amount | Label | Source |
| --- | ---: | --- | --- |
| Price per shop per month | PKR 2,500 (~$8.93) | the founder's **hypothesis**, not tested | `venture/CLAUDE.md`, `venture/docs/first-price.md` |
| FX rate | 280 PKR/USD | **assumed** by the founder, not a measured rate | `first-price.md` |
| Model calls | $0.2070 | **estimated**: prices quoted, tokens guessed | `venture/product/docs/cost-report.md` |
| Runtime | $0.0005 | **estimated**: 5 minutes at $0.0001 a minute, no measurement | `cost-report.md` |
| Review (30 min at $10/h) | $5.0000 | **provisional founder estimate** (2026-12-27): reviewer rate USD 10/hour, 30 minutes per close (0.5 hr) until measured; no measured review time, no quoted reviewer rate yet | `cost-report.md`, decision log 2026-12-27 |
| Privacy filter Container | not measured | **PENDING**: needs a Container run and the Containers pricing page | `privacy-filter-eval.md` |
| **Total direct cost** | **$5.2075** | estimated | `cost-report.md` |
| **Contribution I at PKR 2,500** | **$3.7211** | estimated (price hypothesis x cost model) | `first-price.md` |
| Margin at PKR 2,500 | **41.7%** | estimated: 3.7211 / 8.9286 | worked out from the two rows above |

The review is **96%** of the modelled cost. This is a cost model, not a measurement of a real
close: no review time and no reviewer rate has been measured or quoted yet.

## 3. The biggest line, and what would shrink it

**The review** (review minutes x the reviewer's hourly cost). It is 96% of the modelled cost,
and at double, Contribution I is **-$1.2789** - the customer becomes loss-making.

What would shrink it, in order of effect:

1. **Fewer review minutes per job** - a worker that needs less review (better categorisation,
   clearer exceptions, a tighter review screen). This is the lever the product controls.
2. **A measured review time** - 30 minutes is a guess; one measured close replaces it.
3. **A quoted reviewer rate** - $10/h is a guess; the accountant's rate is unknown.

Model tokens move contribution little and runtime barely at all (see the sensitivity table in
`first-price.md`). `reports/sensitivity.ts` re-runs this for review rate, model mix and context
length on the real month once one exists.

## 4. Price floor at 50 and 70 percent margins

From the estimated direct cost of $5.2075 a shop-month, computed by `priceFloors` (rounded up to
the cent/paisa, so a floor is never below the target margin):

| Margin | Floor (USD) | Floor (PKR at 280) |
| ---: | ---: | ---: |
| 50% | $10.42 | PKR 2,916.20 |
| 70% | $17.36 | PKR 4,860.34 |

**At the PKR 2,500 hypothesis price (~$8.93), the estimated margin is 41.7%: below both floors.**
Two honest readings at once: the cost is estimated, and the price is a hypothesis - but on the
current numbers, PKR 2,500 does not reach even a 50% margin. The floors move linearly with the
real cost, so a measured review cost changes them directly.

## 5. CAC (customer acquisition cost)

**PENDING.** CAC = everything spent to win customers / customers won. The records needed are
the founder's outreach records: time, travel, tools, events, ads and any sales help, per customer
won. `venture/evidence/discovery-tracker.csv` records interviews, not spend, and no customer has
been won yet, so there is no CAC - not zero, unknown. **This needs the founder's pilot and
outreach records.**

## 6. LTV (lifetime value)

**PENDING.** LTV = monthly contribution x the months a customer stays (or contribution /
monthly churn). Both inputs are unknown: contribution is estimated (section 2) and no customer
has stayed any number of months. The retention targets in `venture/docs/metrics.md` are
**PROPOSED**, not measured. **This needs the founder's pilot records.**

## 7. Payback

**PENDING.** Payback (months) = CAC / monthly contribution. With both CAC and contribution
unmeasured, no payback exists yet. **This needs the founder's pilot and outreach records.**

## 8. How sure I am

Very little of this is sure, and it rests on a small number: **ten interviews, three payment
figures, zero paying customers**. The interviews are measured (they happened); the three monthly
figures owners named are quoted (about PKR 12,000, PKR 15,000 and PKR 12,000); the cost model is
estimated; CAC, LTV and payback are unknown. The one finding worth acting on: review time
dominates the cost, so the next measurement should be how long one real close takes to review.

## 9. Sources

- `venture/docs/first-price.md` (price hypothesis, 280 PKR/USD assumption, cost model, sensitivity)
- `venture/product/docs/cost-report.md` (the cost model applied to fifty jobs, all estimated)
- `venture/product/docs/privacy-filter-eval.md` (the Container's cost: PENDING)
- `venture/docs/metrics.md` (retention definitions; targets PROPOSED)
- `venture/evidence/interviews/synthesis-2.md` (ten interviews, three payment figures)
- `venture/docs/pilot-terms.md`, `venture/docs/contract-of-success.md` (drafts: no pilot signed)
- `venture/product/src/reports/contribution.ts`, `reconciliation.ts`, `sensitivity.ts` and `test/reports/`
