# Cost report: fifty jobs, priced

Draft, 19 Dec 2026. **No fifty-job run happened on the dev branch yet** (NEEDS HUMAN: it needs the deploy and the key). The numbers below are the step 13 cost model applied to fifty identical shop-months, marked **estimated**, and the comparison says exactly that.

## Per job (one shop-month, from `venture/toolkit/cost-model/src/run.ts`)

| Kind of work | Cost per job | Label |
| --- | ---: | --- |
| Model calls (categorize, match, exceptions, reports) | $0.2070 | estimated (prices quoted; tokens guessed) |
| Runtime | $0.0005 | estimated |
| Review (30 min at $10/h) | $5.0000 | estimated |
| **Total** | **$5.2075** | |

## Fifty jobs

| Line | Fifty jobs | Label |
| --- | ---: | --- |
| Model calls | $10.35 | estimated |
| Runtime | $0.025 | estimated |
| Review | $250.00 | estimated |
| **Total** | **$260.375** | |

## Comparison with step 13

It is the same model, so the numbers agree by construction: the useful comparison is with the *measured*
run, and there is none. The difference to look for when the real run happens: whether review minutes per
job are really 30 (they dominate everything), and whether each job needs as many model tokens as guessed.

## What must replace these numbers

- A real fifty-job run on the dev branch, with the tokens from the trace.
- The review time measured on one real close.
- Then update `venture/toolkit/cost-model/` with the measured numbers and re-run it.
