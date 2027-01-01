# The First Reference Worker

One worker that shows what our platform makes: **the monthly closer, with the bookkeeper in front.**

## What it is made of

The book's lesson 37.9, read on 2026-12-25, lists what the first one must prove. **One command runs our proof: `npm run reference`.**

| It must prove | Ours | Where |
| --- | --- | --- |
| A crash posts nothing twice | yes | `lab/`, `test/closing.test.ts` |
| Waiting for a person costs nothing | yes | `test/closing.test.ts` |
| A handoff to a workflow starts once | yes | `test/closebook.test.ts`, `test/closing.test.ts` |
| An event sent twice is handled once | yes | `test/closing.test.ts`, `test/billing/` |
| Company and contract are checked on every action | yes | `test/door.test.ts`, `test/cross-tenant/` |
| Each kind of work goes to its own model | yes, never tried with a paid one | `test/platform/platform.test.ts` |
| A conversation is erased from every store | yes, on this computer | `test/deletion.test.ts` |
| One governed improvement, and one rollback | **the way is tested. No real lesson went through it** | `test/learning/` |
| Cost and value agree with the bills | **no: there is no bill** | `test/reports/` |

*Paths are inside* `venture/product/`.

## What it can do today

*With made-up shops, on this computer:* take in a month, match its lines, ask the owner what is unclear, have an accountant sign, book it and close the month. A crash on the way doesn't book twice. 50 closes at once held (`product/docs/load-report.md`).

## What it can't do

- **It hasn't closed one real month.**
- With a real model it was never run: the tests use recorded answers. So how well it reads and asks isn't known.
- It decides nothing by itself. No approved rule sets a limit or a category in code yet, so every unsure line goes to a person.
- One country and one currency for each shop, no payroll, no tax return.
- It learns inside one company only. Each change needs a person's yes.
- Pi Durable is experimental, and pinned.
- QuickBooks only against a stand-in that we wrote.
- It isn't deployed.

## Before we show it to somebody as "our standard"

1. One real month, signed, with the minutes counted.
2. The scores of the step 16 and 34 evals with a real model.
3. One approved rule that a real close used.
