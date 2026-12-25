# The First Reference Worker

One worker that shows what our platform makes: **the monthly closer, with the bookkeeper in front.** The book's lesson 37.9 couldn't be opened from here; *the founder compares.*

## What it is made of

| Part | Ours | Shown by |
| --- | --- | --- |
| Runs, and goes on after a crash | Pi Durable in a Durable Object; Workflows for the close | kill tests in `product/lab/`, `product/test/closing.test.ts` |
| Knows | Rules admitted by ksor, named with their version | `product/docs/learning-rules.md`. **No rule is approved yet** |
| Remembers | The case file for each month, approved memory | `product/test/closing.test.ts`, `product/docs/learning.md` |
| Acts | One door to the books, with approval | `product/test/door.test.ts`, `product/test/contract/` |
| Is kept in its lane | Its list in `src/platform/workers.ts`, walls in the database | `product/test/cross-tenant/` |
| Reached | A page, an API, Claude and ChatGPT through the connector | `product/docs/client-matrix.md` |
| Counted | Usage, cost and contribution for each job | `product/docs/usage.md` |

## What it can do today

*With made-up shops, on this computer:* take in a month, match its lines, ask the owner what is unclear, have an accountant sign, book it and close the month. A crash on the way doesn't book twice. 50 closes at once held (`product/docs/load-report.md`).

## What it can't do

- **It hasn't closed one real month.**
- With a real model it was never run: the tests use recorded answers. So how well it reads and asks isn't known.
- It decides nothing by itself. No rule is approved, so every unsure line goes to a person.
- One country and one currency for each shop, no payroll, no tax return.
- QuickBooks only against a stand-in that we wrote.
- It isn't deployed.

## Before we show it to somebody as "our standard"

1. One real month, signed, with the minutes counted.
2. The scores of the step 16 and 34 evals with a real model.
3. One approved rule that a real close used.
