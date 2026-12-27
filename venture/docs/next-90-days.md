# The next ninety days

Written with my AI on 22 Dec 2026, from `scale-gate.md`, `three-questions.md` and `finance/plan.md`.
Three priorities, each with why and how I will know it worked. Anything that looks like expanding
before the beachhead has one paying shop is challenged at the end.

## Priority 1 - One real pilot month, through the product

**Why:** it is the one thing that turns the PENDING numbers (CAC, LTV, payback, autonomy rate,
review time) into measured ones, and it is the only way to test the promise. Everything else
(segments, SSO, sandbox, GTM) waits on it.

**What:** sign one independent shop and one accountant, onboard through the deployed product,
run one close, get the owner's signature.

**How I'll know:** a signed close exists in the product's own records (usage rows, door decisions,
case file), with the owner's approval - not a screenshot of a chat.

**Blocked by:** a production deploy with Better Auth; an accountant's commitment. Both are named
in `step-26-first-users/NOTES.md`.

## Priority 2 - Measure the review

**Why:** the review is 96% of the cost and both its inputs are guesses. At double, every shop loses
money (`finance/plan.md`).

**What:** time ten reviews (the accountant's or my own, clearly labelled which), and get one
quoted hourly rate from a real accountant.

**How I'll know:** a table of ten measured minutes with a mean, and one quoted rate with a date -
or an honest "could not get it" with what I tried.

## Priority 3 - Make the product deployable and the exam real

**Why:** the deployment is the gap behind tests 1, 2 and 5 of the five tests, and PCSF-F is the
certification this academy prepares me for.

**What:** deploy the Better Auth Worker to production, turn demo mode off, run the cross-tenant
suite in CI; and sit the step 52 diagnostic, plan revision (step 53) and two timed mocks (step 54).

**How I'll know:** a production sign-in with a real user, the CI suite green on Neon, and two mock
scores with the readiness decision written before booking.

## What I am NOT doing in ninety days

- Opening new segments (accounting firms, service businesses) before one shop pays: `gtm/segments.md` has no evidence for them.
- Raising money before a measured CAC: `finance/raising.md` lists the signs not to raise.
- Deploying SSO or the sandbox Cron before a pilot: they are enterprise polish on an unproven product.
- Adding features that do not come from a pilot's actual failure: `scope.md`'s evidence rule.

## What would change this plan

A signed pilot tomorrow -> drop to the pilot and the review only. A measured review cost that
makes the price impossible -> the price decision comes first, before more pilot work. A failed
deploy -> priorities 1 and 3 merge into one.
