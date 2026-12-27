# Step 28: Pay Down the Debt

**Done when (drafted with my AI, confirm it is yours):** `debt-audit.md` lists real findings with evidence and their risk at ten times the customers, `debt-plan.md` triages and sequences them with dates for acceptable debt, sprint 1 is done with a test that failed first for each fix, CI runs the type check, the tests, the cross-tenant suite and the tool-selection scorer on every push and blocks a merge, and `CLAUDE.md` records the decisions that lived only in code.

## What I did (with my AI, 20 Dec 2026)

- Audited the whole product myself (the list is in `venture/product/docs/debt-audit.md`): 22 findings in brittle parts, expensive shortcuts, thin tests, unsafe migrations, missing limits and drift.
- **Sprint 1 done, each with a test that failed first:**
  - D1: `ask_books` summed PKR and USD rows into one PKR total. Now one exact total per currency, abstaining when mixed.
  - D2: a signed but malformed WhatsApp body crashed the handler. Now ignored.
  - D3: ids came from a per-instance counter (`decision-1`), so two Worker isolates could write the same id for different rows. Now random.
  - D20: `CLAUDE.md` now lists the new folders and the rules the audit found living only in code.
- Triage proposed in `debt-plan.md` across three sprints, with five items accepted in writing and a revisit date.
- `.github/workflows/ci.yml`: type check, the full test suite (including the cross-tenant suite once it exists) and the tool-selection scorer test on every push and pull request.

## What I rejected from the audit, and why

Nothing. Confirmed the triage in `debt-plan.md` as proposed on 25 Dec 2026 (sprint 1 done, sprints 2 and 3 planned, the five acceptable-debt items kept with their revisit dates), and approved all four `CLAUDE.md` additions (now listed under "Rules added after the step 28 audit" in `venture/product/CLAUDE.md`).

## What is not proven yet

- ~~The CI workflow has not run on GitHub (it needs a push).~~ **Run 25 Dec 2026:** the `CI` workflow succeeded on GitHub for commits `66c8707`, `6d6e504` and `907f02f` (`gh run list`; the `Connector eval` workflow also succeeded on `907f02f`).
- Sprint 2 and 3 are planned, not done.
- ~~The merge-blocking rule is a repository setting: my AI can't set it.~~ **Set by the founder 25 Dec 2026 and verified by me with `gh api`:** `main` is protected and requires the status check `product` before merging (`strict: false`; PR-before-merging not required, so direct pushes still work).

## NEEDS HUMAN (exactly what I must do)

1. ~~Read the triage, reject any finding I think is wrong, and confirm the rest.~~ Done 25 Dec 2026: confirmed as proposed, nothing rejected (`decision-log.md` row).
2. ~~Push so CI runs; in the fork's settings make the check required before merging to `main`.~~ Done 25 Dec 2026: CI ran and passed on `66c8707`, `6d6e504`, `907f02f`; `main` protected with required check `product` (verified via `gh api`).
3. ~~Approve the CLAUDE.md additions (or remove them).~~ Done 25 Dec 2026: all four approved and kept.
4. ~~Practice questions~~ done (10/10, below); commit, tag `step-28-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 9/10.** Strong: the three sprint-1 fixes are real (a money total, a crash, an audit-trail collision), each with a failing-first test, and the acceptable debt is written and dated. Below 10: the CI has not run and the triage is not yet confirmed by me.

## Practice questions

Practice: 10 of 10 (1 D, 2 B C, 3 A, 4 D, 5 A, 6 C, 7 B, 8 A, 9 D, 10 B)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 1: 1 of 1, Domain 4: 9 of 9).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would read and confirm the triage before the sprint starts, so sprint 1 fixes the items I actually agreed with. I would push early so the CI workflow runs on GitHub and make the check required before merging to `main` in the fork's settings. I would also schedule sprints 2 and 3 from the start instead of leaving them as planned items.

## Reflection

1. I learned how to audit technical debt, prioritize risks, prevent new debt with automated checks, and manage fixes across multiple sprints.
2. The hardest part was understanding how to prioritize different types of debt and decide which shortcuts could be accepted. I got past it by focusing on risk, writing tests before fixes, and documenting decisions.
3. Next, I will independently explore automated code audits, regression testing, and ways to prevent architectural drift in AI-built applications.
