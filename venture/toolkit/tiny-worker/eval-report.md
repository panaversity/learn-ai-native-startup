# Eval report: categorize one bank line

Written on 2027-01-01 by `eval/report.ts`. Costs are the worker's own calls at list price, without the judge. On a free plan nothing was charged.

- gemini-3.5-flash-lite: $0.3 in and $2.5 out, per million tokens
- gemini-3.1-flash-lite: $0.25 in and $1.5 out, per million tokens

## Cases we may improve on

| Model | Right category | Sound reason | Total cost | Cost per job |
| --- | --- | --- | --- | --- |
| gemini-3.5-flash-lite | 14 of 15 | 15 of 15 | $0.003671 | $0.000245 |
| gemini-3.1-flash-lite | 15 of 15 | 14 of 15 | $0.002679 | $0.000179 |

| Model | Case | Bank line | What failed | Right answer | Worker's answer |
| --- | --- | --- | --- | --- | --- |
| gemini-3.1-flash-lite | c02 (common) | GREEN VALLEY DAIRY 612.40 DR | reason | Cost of goods sold - Dairy | Cost of goods sold - Dairy |
| gemini-3.5-flash-lite | k01 (costly) | TRANSFER FROM OWNER 5,000.00 CR | category | Owner's money in or out | Owner' s money in or out |

<details><summary>Tokens and cost of each case</summary>

| Model | Case | Tokens | Cost |
| --- | --- | --- | --- |
| gemini-3.5-flash-lite | c01 | 506 | $0.000261 |
| gemini-3.1-flash-lite | c01 | 504 | $0.000187 |
| gemini-3.1-flash-lite | c02 | 496 | $0.000185 |
| gemini-3.5-flash-lite | c02 | 498 | $0.000260 |
| gemini-3.5-flash-lite | c03 | 496 | $0.000233 |
| gemini-3.1-flash-lite | c03 | 493 | $0.000167 |
| gemini-3.5-flash-lite | c04 | 487 | $0.000232 |
| gemini-3.1-flash-lite | c04 | 487 | $0.000171 |
| gemini-3.5-flash-lite | c05 | 498 | $0.000233 |
| gemini-3.1-flash-lite | c05 | 498 | $0.000172 |
| gemini-3.5-flash-lite | c07 | 484 | $0.000224 |
| gemini-3.1-flash-lite | c07 | 485 | $0.000168 |
| gemini-3.5-flash-lite | c08 | 528 | $0.000264 |
| gemini-3.1-flash-lite | c08 | 525 | $0.000188 |
| gemini-3.5-flash-lite | c09 | 486 | $0.000229 |
| gemini-3.1-flash-lite | c09 | 487 | $0.000171 |
| gemini-3.5-flash-lite | c11 | 521 | $0.000247 |
| gemini-3.1-flash-lite | c11 | 517 | $0.000176 |
| gemini-3.5-flash-lite | c12 | 490 | $0.000236 |
| gemini-3.1-flash-lite | c12 | 487 | $0.000168 |
| gemini-3.5-flash-lite | c14 | 493 | $0.000234 |
| gemini-3.1-flash-lite | c14 | 500 | $0.000182 |
| gemini-3.5-flash-lite | c15 | 491 | $0.000233 |
| gemini-3.1-flash-lite | c15 | 492 | $0.000173 |
| gemini-3.5-flash-lite | a01 | 526 | $0.000259 |
| gemini-3.1-flash-lite | a01 | 526 | $0.000190 |
| gemini-3.5-flash-lite | a03 | 513 | $0.000257 |
| gemini-3.1-flash-lite | a03 | 513 | $0.000187 |
| gemini-3.5-flash-lite | k01 | 544 | $0.000269 |
| gemini-3.1-flash-lite | k01 | 542 | $0.000194 |

</details>

## Held-out cases

| Model | Right category | Sound reason | Total cost | Cost per job |
| --- | --- | --- | --- | --- |
| gemini-3.5-flash-lite | 5 of 5 | 4 of 5 | $0.001238 | $0.000248 |
| gemini-3.1-flash-lite | 5 of 5 | 5 of 5 | $0.000901 | $0.000180 |

| Model | Case | Bank line | What failed | Right answer | Worker's answer |
| --- | --- | --- | --- | --- | --- |
| gemini-3.5-flash-lite | c13 (common) | GREEN VALLEY DAIRY 598.00 DR | reason | Cost of goods sold - Dairy | Cost of goods sold - Dairy |

<details><summary>Tokens and cost of each case</summary>

| Model | Case | Tokens | Cost |
| --- | --- | --- | --- |
| gemini-3.5-flash-lite | c06 | 495 | $0.000234 |
| gemini-3.1-flash-lite | c06 | 497 | $0.000176 |
| gemini-3.5-flash-lite | c10 | 485 | $0.000236 |
| gemini-3.1-flash-lite | c10 | 479 | $0.000164 |
| gemini-3.5-flash-lite | c13 | 489 | $0.000237 |
| gemini-3.1-flash-lite | c13 | 491 | $0.000177 |
| gemini-3.5-flash-lite | a02 | 510 | $0.000258 |
| gemini-3.1-flash-lite | a02 | 512 | $0.000190 |
| gemini-3.5-flash-lite | k02 | 542 | $0.000273 |
| gemini-3.1-flash-lite | k02 | 539 | $0.000194 |

</details>
