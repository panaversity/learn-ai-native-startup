# Step 25: Measure Before Launch

**Done when (drafted with my AI, confirm it is yours):** `metrics.md` defines activation, Day 7 and Day 30 retention, revenue and referral with targets and false positives, committed before any user; usage rows carry one correlation id per job and are written by the worker, the Workflow and the MCP server, under forced row-level security; the weekly report runs and shows the share of jobs accepted without correction; and the Sean Ellis survey is ready, with answers stored without personal details.

## What I did (with my AI, 20 Dec 2026)

- `src/usage/usage.ts`: the strict usage row (company, job, correlation id, kind, model, tokens in and out, cost, review minutes, accepted or corrected), a store interface with the same company filter the Neon RLS policy enforces, `recordUsage` (the company comes from the caller; a row input carrying a `companyId` is refused), `newCorrelationId`, and `verifiedAutonomyRate` over judged work only.
- `src/usage/weekly-report.ts`: a pure weekly report - active companies, jobs, cost per job, the accepted-without-correction share and Day 7 / Day 30 retention by weekly cohort - and its printer.
- `scripts/weekly-report.ts`: prints the report from a JSON file of anonymized rows.
- `migrations/0003_usage.sql`: the `usage` table with forced row-level security, the company policy, the Worker grants and two indexes.
- Tests in `test/usage/usage.test.ts` (6): one row per model call sharing one correlation id; a company reads only its own rows; a company id in the input is refused; the verified autonomy rate (130/200 = 65%); the report on fifty made-up jobs (3 companies, 50 jobs, cost per job, 88.9% accepted, one cohort with Day 7 = 2 and Day 30 = 1); and the printed report.
- `venture/docs/metrics.md`: definitions and **proposed** targets (marked), false positives, and the date rule. The targets are mine to set: they are marked PROPOSED until I confirm them.
- `venture/docs/sean-ellis-survey.md`: the three questions, when it is sent, and how answers are stored with company and role but no name or contact details.

## What is not proven yet

- The report has run on made-up jobs only: the real baseline starts with the first pilot.
- ~~The correlation id is carried in the MCP logs and the usage rows; the worker and Workflow stores do not yet record it on every line.~~ **Done 25 Dec 2026:** every line of the conversation store's `history` (`src/worker/conversation.ts`) now carries one correlation id per job (a receipt and its approval decision share it); the MonthlyClose state's `steps` and `events` (`src/workflow/monthly-close.ts`) carry one id per company and period; and the deployed Workflow logs one JSON line per step with the same id (`deploy/stage3-worker.ts`). Tests added in `test/worker.test.ts` and `test/workflow.test.ts`; `npm run typecheck` clean; full local suite 572 passed, 49 skipped (25 Dec 2026).
- **Still open from the "Done when" sentence:** usage rows themselves are still written only from the control plane (`src/platform/control-plane.ts`); the Pi worker and the MonthlyClose Workflow stamp the id on their store lines and logs but do not yet write their own usage rows, and no Neon-backed usage store is wired. No real customer job has passed through any of it.

## Agent run on the dev branch (21 Dec 2026)

The `usage` table exists on the Neon dev branch (migration 0003 applied). Inside one
transaction I inserted 50 made-up jobs for 3 companies, read them back per company,
rolled the transaction back, and printed the report with the real
`weeklyReport`/`formatReport` code. Nothing was left in the table (0 rows after).

- **The tenant wall, tested as `ledger_worker` (not the owner):** company A saw its
  17 rows, B its 17, C its 16; no company saw another's row. Note for future tests:
  `neondb_owner` has `BYPASSRLS`, so a row-level-security test run as the owner proves
  nothing.
- **The report output (made-up data):**

```text
Weekly report, as of 2026-12-21T08:13:07.415Z
Active companies: 3 (activated: 3)
Jobs: 50; cost per job: 0.0007 USD
Accepted without correction: 77.3%
Weekly cohorts:
  2026-W48: 3 companies; Day 7: 3; Day 30: 0
```

- The 77.3% is 34 accepted of 44 judged (6 rows still pending were left out), which is
  the behaviour the step asks for.

## NEEDS HUMAN (exactly what I must do)

1. ~~Confirm or change the proposed targets in `metrics.md` and commit it **before** the first user.~~ Confirmed as proposed on 22 Dec 2026 (decision log) - commit is the founder's.
2. Practice questions; commit, tag `step-25-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 8/10.** Strong: the report is pure and tested with fifty made-up jobs, the usage row can't carry a company, and the targets are marked as proposals instead of being silently chosen for me. Below 10: the targets are not confirmed, the correlation id is not yet on every line, and the Neon run is missing. *(Updated 21 Dec 2026: the Neon dev-branch run was completed - see the Neon run section above.)*

## Practice questions

Practice: 11 of 11 (1 A, 2 C D, 3 B, 4 C, 5 D, 6 B, 7 A, 8 B, 9 D, 10 C, 11 A)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 6: 11 of 11).

## Predictions before the data (written 25 Dec 2026, my own forecast)

- Activation: 2 of the first 3 pilot shops close their first month within 30 days
- Day 7 / Day 30 retention: Day 7 70% / Day 30 50% of activated shops
- Revenue: 1 shop paying after the pilot by day 60
- Referral: 0 referred shops by day 90

## What I would do differently

If I did this step again, I would confirm the proposed targets in `metrics.md` before building the report, since the targets are mine to set and they are still marked proposed. I would put the correlation id on every worker and Workflow line from the start, not only in the MCP logs. I would also fill the predictions before the first pilot, because the report has only run on made-up jobs so far.

## Reflection

1. I learned how to measure product-market fit using activation, retention, revenue, referrals, and verified autonomy instead of relying only on sign-ups.
2. The hardest part was understanding how to identify false positives and calculate meaningful product metrics. I got past it by focusing on real customer value, repeat usage, and reliable data.
3. Next, I will independently explore cohort analysis, product analytics dashboards, and ways to measure customer retention and product-market fit.
