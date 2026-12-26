# Did it get better, and cheaper?

**There is no before and after yet.** No real shop has used the worker, no real model has dreamt, and no release has done a real job. What follows is what was measured, and the form for the rest. Never fill it from made-up shops.

## Verified autonomy and cost

Verified autonomy: of the jobs a person judged, the share accepted without a correction. `npm run learning -- compare` and `npm run report` give both columns.

| | Before | After the release | After the typed tool | Jobs behind it |
| --- | --- | --- | --- | --- |
| Verified autonomy | *open* | *open* | *open* | 0 |
| Cost of a job | *open* | *open* | *open* | 0 |

## What was measured: the typed tool

Measured on 2026-12-25 with a scripted model and made-up months: how many letters the model must read to answer "did I pay anyone twice?". Exact for these months. **It says nothing about whether a model would have got the answer right.**

| Payments in the month | The list, as before | `find_double_payments` | All that is sent to the model in the job, before | After |
| --- | --- | --- | --- | --- |
| 20 | 3,877 | 299 | 30,262 | 26,687 |
| 60 | 11,077 | 299 | 37,461 | 26,690 |
| 150 | 27,398 | 300 | 53,783 | 26,690 |

At four letters to a token and $2 for a million tokens in, 150 payments are about 6,800 tokens, or **1.4 cents a question** at list price. So the tool isn't worth it for the money. It is worth it because code doesn't add up wrong, and because the cost no longer grows with the shop.

Most of what is sent, about 26,000 letters, is our own instructions and tools, twice. Caching makes that cheaper, and nothing here measures by how much.

## Did learning pay for itself?

(cost of a job before, less cost after) × jobs in a month, plus the accountant's minutes saved × their price, less what dreams and gates cost. Each part comes from `usage`. **All open.**

- The most learning may cost is $1 a month for each shop, by `learning-rules.md`.
- An accountant's minute costs us far more than a model's answer (`venture/docs/unit-economics.md`). So a lesson pays if it spares corrections, and hardly by saving tokens.
