# Traction

Written with my AI on 22 Dec 2026. What the company actually achieved, as it is. It is not graded
on size, only on honesty.

## The numbers

| Measure | Value | Evidence |
| --- | ---: | --- |
| Paying customers, independent retailers | **0** | no signed agreement exists (`evidence/pilots/` holds templates only) |
| Paying customers, any other segment | **0** | - |
| Revenue | **0** | no invoice, no payment |
| Measured contribution | **0** (none measured); $3.7211 a shop-month is estimated | `unit-economics.md` |
| Verified autonomy rate | **not measured** | no real close has run |
| Week away held? | **no - not taken** | `operations/week-away.md` is a template |

## What is measured

- **The product's tests:** 532 passed, 16 skipped, 0 failed (22 Dec 2026, `venture/product`).
- **The eval:** the economy model 7/15 on the dev set and the frontier 5/15, held-out 2/5 both, with the judge's cost separate (`../toolkit/tiny-worker/eval-report.md`).
- **One real model job's cost:** 3,594 input + 164 output tokens = $0.0011445 (`step-18` NOTES).
- **A staging deployment:** `ledger-desk-pi-staging` answers `/health` and refuses the wrong company (`step-20` NOTES).
- **Real people:** 10 interviews and 5 prototype sessions (`evidence/`).
- **An external-style review** that found real problems, kept in the repo: `review-00-46.md`.

## Why it is zero

The product is built; the business is not. No pilot is signed, the production deploy has not run,
and no channel experiment has started. The founder works about 10 hours a week, and the wait is
calendar time with real people, not more code.

## What would change the number

One signed pilot and one closed month would move every PENDING row at once. Until then, zero is
the truthful answer, and it is reported as zero, not as "early traction".
