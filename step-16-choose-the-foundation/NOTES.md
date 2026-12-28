# Step 16: Choose the Foundation — Notes

**Done when:** one spec runs on two foundations, both were killed mid-run and I know what each did, two models are scored on five questions, and the foundation is my choice, priced with our own numbers.

**Status on 2026-12-28:** both workers built and killed, and the memo priced with step 13's numbers in rupees. The two models aren't scored: that needs an Anthropic key with credit. Not tagged.

**Out of order, on purpose:** this was built on 2026-12-22, before step 15's gate, which was decided on 2026-12-28. The founder had asked to start step 16 anyway. If the interviews change the idea, this worker is cheap to throw away; the foundation work stays useful.

## What was done, and by whom

- The AI wrote the spec, tests, code, eval set-up and memo. The step asks the founder to write the spec and tests; the founder left them to the AI.
- The spec and 17 failing tests were committed before any worker code. Four more tests came with the code: one operation ID is one question, and a cap on model calls, on both foundations.

## What each did when killed

- **Pi Durable** finished the same question by itself, both times.
- **OpenAI Agents SDK**, with nothing added, lost the work both times. Those two tests are marked as expected failures, so the suite tells us if that ever changes.

## Checks

- `npm test` on Node 24: 19 passed, 2 expected failures. Type check clean.
- The real Worker ran on this computer: an unknown shop gets 404, an empty question 400, and with no key it answers `unanswered` instead of inventing a figure.
- A deploy dry run works. Nothing was deployed.
- Of the review checklist, checked by the AI: the shop is never a tool input; money is added up in code; no key in any file; model calls are capped. The book's lesson 33.8 wasn't opened.

## Found on the way

- The academy's test package, `@cloudflare/vitest-pool-workers`, has been renamed to `@cloudflare/vitest-plugin`. We use the new one.
- Pi 1.8 doesn't list the newest Sonnet, so the worker uses `claude-sonnet-5-5`.
- Our numbers don't support "the open stack is cheaper". See the memo.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | Real kills, in the real runtime |
| Completeness | 6 | No paid model run, no Neon, no measured cost |
| Honesty | 9.5 | The memo argues against the default |

## Open, and only the founder can do it

- [x] Confirm or change the foundation: Pi Durable, 2026-12-22
- [ ] An Anthropic key with credit in `.dev.vars` on my computer, then `eval/README.md`; put the scores in the memo
- [ ] A Neon project with `production` and `dev` branches
- [ ] Read `src/pi-worker.ts` against book lesson 33.8's checklist
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
