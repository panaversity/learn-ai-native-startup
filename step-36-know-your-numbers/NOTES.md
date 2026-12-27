# Step 36: Know Your Numbers

**Done when (drafted with my AI; not confirmed by me yet):** a monthly contribution statement per customer and per worker is built by tested code from usage rows - revenue, model cost, runtime with the step 31 privacy filter Container as its own line, review minutes at the reviewer's cost, Contribution I, then worker and platform costs, Contribution II - it reconciles with the month's provider bills within five percent or explains every difference, sensitivity runs on review rate, model mix and context length, the 50 and 70 percent price floors are set, and `venture/docs/unit-economics.md` holds the statement, the biggest line, the floors and CAC, LTV and payback from my records, each labelled with how sure I am.

## What was done (with my AI, 21 Dec 2026)

- `src/reports/contribution.ts`: the monthly statement, pure over usage rows.
  - Exact money: micro-USD as bigint for model and runtime costs; the step 17 `Money` for revenue, reviewer cost and prices. A JS float never does money arithmetic; review minutes are read once through their exact decimal text.
  - Per customer and per worker: revenue, model cost (`costMicroUsd`), runtime (worker, workflow, and the privacy filter Container as its own line - 0 means "not measured", never "free"), review micro-minutes x the reviewer's hourly cost, Contribution I; then each worker's cost and the shared platform cost, Contribution II.
  - Splits are exact (largest remainder): every part sums to the whole, and the review cost is rounded once and then split by minutes.
  - Two currencies stay apart (`usdMicro` never includes PKR); a single USD number exists only with an explicit FX rate and its source. A PKR reviewer cost or a PKR price floor without a rate is refused.
  - `priceFloor` / `priceFloors` / `meetsMargin`: the 50 and 70 percent floors, rounded up, compared exactly.
  - The printer uses anonymous labels only (`customer-1`, `worker-1`), never a name or a company id.
- `src/reports/reconciliation.ts`: bills by provider, service and category (model, runtime, privacy-filter, platform, review), with an optional explanation per line or category. The five percent test is done in integers (strictly over is flagged); a difference is `matches`, `explained` or `unexplained`, and a missing bill for a statement line is flagged too. A PKR bill converts only at an explicit rate.
- `src/reports/sensitivity.ts`: review rate (review minutes), model mix (basis-point shares of model prices) and context length (input tokens), one at a time, re-priced exactly from tokens and rounded once. Each scenario shows cost per job and the 50/70 floors (USD, and PKR with a rate), and the report names the biggest line.
- `venture/docs/unit-economics.md`: filled only with sourced numbers - the price hypothesis, the assumed 280 PKR/USD, the estimated $5.2075 cost, the 41.7% estimated margin and the $10.42 / $17.36 floors - and CAC, LTV and payback marked PENDING with the records they need. No bill, customer or revenue figure is invented.

## Test results (21 Dec 2026)

- `npx vitest run test/reports`: **26 passed** (3 files). They prove: per-customer and per-worker totals and labels; every split part sums to the whole; worker revenue is an allocation; PKR and USD are never summed (and `addMoney` refuses them); a PKR cost without a rate is refused; a negative contribution when review costs more than the fee; the privacy line as its own line with 0 = not measured and a measured value; no customer name or company id in the printed report; exact allocation and micro-USD rounding; the 50/70 floors and the margin check; reconciliation accepts within 5%, flags an unexplained >5%, accepts the same difference explained, takes the exact boundary, flags a bill for a line the statement cannot see, flags a statement line with no bill, and converts a PKR bill only at a rate; sensitivity scales review exactly, re-prices a mix and a doubled context, names the biggest line, and refuses mixes without prices or shares that are not 100 percent.
- Full suite `npx vitest run` in `venture/product`: **307 passed, 38 skipped** (43 files passed, 8 skipped - the skipped ones need the Neon branch or a deployment).
- `npx tsc --noEmit`: clean.

## What is not proven yet

- **The statement has never run on a real month.** There are no production usage rows and no provider bills in the repo; every test uses made-up rows.
- **The privacy filter Container's cost is not measured** (it does not exist yet), so its line is 0 = not measured in every statement.
- **The reviewer's rate and the review minutes are guesses** ($10/h, 30 min), not measurements or quotes.
- **The allocations are a reporting convention, not a measurement**: runtime and platform cost split by model calls, a worker's revenue split by calls. They are printed with the statement for that reason.
- **Model-mix and context scenarios need a price list** the founder supplies; no real price list is committed, and the base rows re-priced may differ from the recorded cost.
- **280 PKR/USD is assumed**, not a measured rate.
- **CAC, LTV and payback do not exist yet**: no customer has been won, no pilot month has run, and the outreach spend is not recorded.

## NEEDS HUMAN (exactly what I must do)

1. Confirm or rewrite the "Done when" sentence. ~~Decide the reviewer's hourly rate and the review minutes to use until they are measured.~~ **Done (provisional, 2026-12-27):** reviewer rate USD 10/hour; review time 30 minutes per close (0.5 hr) until measured (recorded in decision log / unit-economics).
2. On the first pilot month: run the statement on the month's usage rows and the downloaded bills (aggregate only, no customer names in anything committed), reconcile, and explain every difference over five percent in `unit-economics.md`.
3. Decide the price: at the estimated cost, PKR 2,500 is below both the 50% and the 70% floor.
4. Fill CAC, LTV and payback from my pilot and outreach records when there are any; never from a guess.
5. Answer the ten practice questions on my own, write three reflection lines, commit, tag `step-36-done`, push in GitHub Desktop.

## Practice questions

Practice: 10 of 10 (1 B, 2 D, 3 C, 4 A D, 5 C, 6 B, 7 A, 8 C, 9 D, 10 A)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would get the reviewer's rate and the review minutes measured before building the statement, because both are still guesses. I would run it on the first pilot month's real usage rows and the downloaded provider bills and explain every difference over five percent, since the statement has only seen made-up rows. I would also decide the price against the 50 and 70 percent floors, because PKR 2,500 sits below both at the estimated cost, and fill CAC, LTV and payback only when there are records to fill them from.

## Reflection

1. I learned how contribution margin, CAC, LTV, payback period, and price floors help founders understand whether their business model is financially sustainable. I also learned why sensitivity analysis matters.
2. Understanding how these numbers connect was challenging. I approached them by looking at each metric separately and understanding how changes in costs, pricing, and customer acquisition affect profitability.
3. I will practise calculating CAC, LTV, contribution margins, and payback periods using realistic business examples.
