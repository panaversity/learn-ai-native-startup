# Step 49 - The Financial Model: notes

**Done when (draft, written with my AI - confirm it is yours):** a tested twelve-month model with
three scenarios, break-even, runway and a cap table exists; every assumption is labelled measured
or assumed with its source; the fleet's price, build-or-rent, the plan, the raising case and the
first reference worker are written for my numbers; and the model refuses an unlabelled assumption.

## What was built (22 Dec 2026, the engineering agent)

### Code in `venture/product/`

- `src/reports/financial-model.ts` - framework-free, strict TypeScript, zod for parsed inputs, exact
  integer micro-USD money (bigint), like `src/reports/contribution.ts`. It provides:
  - `monthlyModel(input)`: twelve months of shops, revenue by the three earning routes (services,
    recurring, training), contribution from a step 36 statement (`directCostPerCustomerFromStatement`),
    fixed costs (founders, expert review, hosting, tools), cash at each month end and the break-even
    month;
  - `breakEvenUnits(fixedCosts, contributionPerUnit)` and `runwayMonths(cash, monthlyNetBurn)`,
    each returning `null` on a zero or negative divisor - never Infinity or NaN;
  - `runScenarios(input, multipliers)` for slow, expected and fast, from multipliers the caller sets;
  - `capTable(input)`: before and after one round from pre-money, amount raised and an option
    pool, then after two more rounds, by successive multiplication (100 x 0.8 x 0.75 = 60, not 45);
  - every assumption carries a label (`measured` | `assumed`) and a source, and an assumption with
    no label (or a label with no source) is refused.
- `test/finance/financial-model.test.ts` - 36 behavioural tests, including break-even
  (9000/6 = 1500), runway (120000/15000 = 8), three-round dilution, zero-divisor guards, the
  choose-two guard on raising, the refusal of an unlabelled assumption, and a twelve-month cash
  reconciliation.

### Documents in `venture/docs/finance/`

- `fleet-and-price.md` - the fleet of workers with a cost per shop-month, the price worked out from
  direct cost plus a share of the platform and a margin, the 14-shop fixed-cost break-even, and
  build-or-rent compared on this venture's numbers ($5.2075 vs $5.2208).
- `plan.md` - the assumption table (every row labelled), break-even, the three scenarios with their
  break-even months, runway, the three earning routes and when each pays, and the bootstrapping or
  raising case with what would change it. **The decision is left to the founder, marked FOUNDER
  DECIDES.**
- `raising.md` - the milestone outside money buys, one round's cap table (100% -> 73.33% founder),
  then two more assumed rounds (-> 46.93%), each holder after each round, the signs not to raise,
  and the line that a qualified adviser must check any real term sheet.
- `reference-worker.md` - the First Reference Worker (the close worker) with its layers, what it can do, what it cannot do yet, and what would make it a full reference.

## Deviation worth knowing

The step names `venture/product/reports/financial-model.ts`. This repo keeps report modules in
`venture/product/src/reports/`, so that the typecheck and the test run cover them; the file is
there, and `venture/product/reports/` does not exist at the top level.

## Tests and verification

| What | Command | Result |
| --- | --- | --- |
| The finance suite | `node --env-file=.env node_modules/vitest/vitest.mjs run test/finance` | **36 passed, 0 failed** (1 file) |
| The GTM suite (fixed in the same session) | `... run test/gtm` | 26 passed after the fix |
| TypeScript | `npx tsc --noEmit` | **clean** (exit 0) |

## For the founder (do not let the AI do these)

1. **Practice questions.** Answer the step's questions on your own, then record the score and the
   domains of any misses here. Score: 12 / 12. Missed domains: none
2. **The decision-log row.** The main decision is yours: bootstrapping or raising, and the price
   question. Write it with the options you weighed and who decided.
3. **The numbers only you have:** opening cash, your pay, your real fixed costs. Replace the
   assumed rows in `plan.md` (they are deliberately placeholders).
4. **Gilsdorf grades** with their evidence, after your own rounds.
5. **Reflection.** Three lines in your own words.
6. **Commit, tag `step-49-done`, push** in GitHub Desktop. No git command was run by the AI.

## What I would do differently

- **I wrote documents around numbers that are mostly assumptions.** The model is real and tested,
  but the plan's scenarios rest on churn and joins I chose; a reader could mistake the tables for
  forecasts. A single bold "all assumed" banner above each table would be more honest than a label
  per row.
- **The cap table's valuations are mine to set, not the founder's.** I used round numbers so the
  arithmetic is checkable, but the founder should replace them (or delete them) before anyone reads
  the document as a plan.
- **I kept the price at PKR 2,500 while the model shows a 41.7% margin below both floors.** That is
  the honest state (a hypothesis), but the plan should lead with the price question, not bury it in
  the assumptions.
