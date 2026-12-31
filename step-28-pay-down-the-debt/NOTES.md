# Step 28: Pay Down the Debt — Notes

**Done when:** the audit has evidence for each finding, every finding is sorted, sprint 1 is fixed with tests that failed first, and a red check blocks a merge to `main`.

**Status on 2026-12-31:** all of it. The founder set the rule on `main` that day, and we tried it: [pull request 1](https://github.com/taha12-ok/learn-ai-native-startup/pull/1) had one test that failed on purpose. The check ran, went red at "The walls between shops", and GitHub reported the merge as blocked. Nobody merged it. It is closed. The AI isn't allowed to delete a branch on GitHub, so the founder deletes `claude/ci-block-check`. The same code without that test was green just before (commit `19b3db3`). **Not tried yet:** that a green pull request can be merged by the founder alone.

## What was done

- **The audit:** 18 findings, `venture/product/docs/debt-audit.md`. Measured with 50 made-up shops and two years of books.
- **The plan:** 7 fixed now, 7 alongside later steps, 4 kept with a date.
- **Sprint 1:** each fix has a test that failed first, except the CI setting. All tests pass afterwards.
- **CI** runs on every push and pull request: types, the walls between shops as a step of its own, the tool eval, all other tests, and the screens.

**What surprised us:** the queries we feared took 2 ms. What was slow was asking 607 times instead of once. And a limit of twenty messages, tested since step 20, had never worked: one turn took 26.

## Findings the founder rejects, and why

*(open: read all 18, and mark each you think is wrong)*

## Known gaps

- **"From recorded answers" has no answers yet.** No model has been asked, for want of a key. CI says so in its output, and doesn't claim a score.
- **No Neon branch:** the migration was only tested on a local Postgres.
- **The lessons weren't read:** 33.8, 34.8, 35.8, 15.7, 24.3, 19.6 and 27.6. The site can't be opened from the AI's computer.
- **CI was off from 2026-12-27 to 2026-12-31.** GitHub had stopped Actions on this fork, "due to the scale of GitHub Actions usage", so pushes in those days were tested only on the AI's computer. One test had been broken since step 24 and wasn't noticed until step 28. The first run after that failed, and it was right: since the missing-bills work in step 24, the tool `send_bill` had no request in either eval set, and both eval scripts couldn't even start outside Cloudflare. Both are fixed. The second run stopped at the check of the expert's rules, which had never run with rules in it: it needs the whole Git history, and it compared the time of the build. The founder turned Actions on again. We push less often now, with more in each push.
- **An AI audited its own code.** It finds what it can imagine.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Audit | 7 | Measured, with file and evidence. Nobody else has looked |
| Sprint 1 | 8 | Seven tests that failed first, six deliberate breaks |
| Checks that block | 8 | Tried with a pull request that fails. A green one hasn't been merged yet |

## Open, and only the founder can do it

- [x] Go through the 18 findings, and reject those that are wrong: the founder rejected none on 2026-12-31, from a summary of one line each. The founder hasn't checked them against the code
- [x] Argue the four debts we keep: done on 2026-12-31. The founder kept D8, D10 and D14, and had D11 (one bank account for each shop) fixed. The reasons are in `venture/product/docs/debt-plan.md`
- [ ] Rehearse the way by hand once with made-up data (`venture/product/docs/runbook.md`, chapter 7)
- [x] Set the rule on `main`: done by the founder on 2026-12-31. No one may bypass it, and no approval is needed
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What I would do differently: audit, triage, sequence, then the first sprint with its tests. And I'd have GitHub Actions turned on from the start, so that hidden mistakes aren't found four days later

## Reflection

The founder's own words from 2026-12-31, in Roman Urdu, translated by the AI:

- **What I learned:** It was new to me that debt in agent-written code piles up at the speed of the prompts. Each shortcut looks reasonable alone, but together they are expensive. And the sorting into "fix now", "alongside" and "accept in writing" is the real work, not fixing everything in one sprint.
- **What was hard, and how I got past it:** Deciding which of the four debts we kept was really "not yet", and which was a real problem. I picked D11 (two bank accounts), because our whole slice runs on the bank statement, and shops with one to three branches often have two accounts.
- **What I will learn next on my own:** Writing the test for a behaviour before each fix, not after it. And putting decisions into the standing instructions, so that a new session doesn't drift.
