# Step 35: Production Ready

**Done when (drafted with my AI; not confirmed by me yet):** my load harness can replay ten times my pilot's close volume, including the busiest moment when every close starts at once, it refuses to run without an explicit budget cap and stops for my approval after printing its cost estimate, my service levels are measured from usage rows with alerts only on the symptoms customers feel, and my runbook, restore drill and incident drill can be followed by someone who is not me.

## What was done (with my AI, 21 Dec 2026)

- `scripts/load-test.ts`: a load harness for the in-process close path (`MonthlyClose` + `Coordinator`, memory stores) with made-up companies, one close each.
  - It refuses to run without `--max-cost-usd` (an explicit budget cap).
  - It estimates the cost first from a per-job price (`--price-per-job-usd`, default $0.207, the cost model's price) and prints it before any work; it stops for approval unless `--approved` is passed, and refuses when the estimate is over the cap.
  - The volume is `--pilot-jobs-per-month` x `--multiple` (default 10).
  - It includes the busiest moment (every close starting at once), retried starts that must not start a second process, owner answers and reviews with limited concurrency, and it records latency percentiles (p50/p90/p95/p99/max/mean) and failures per operation, plus cross-company checks, in a JSON summary (`--out`, default `load-summary.json`).
  - **It calls no model:** recorded answers are replayed with their recorded latency, so the run costs $0; the output and the summary say so plainly. The real staged run with model calls is mine, with the cap.
- `test/load/load.test.ts`: a small capped run (4 made-up closes, zero cost) proving the refusal without a cap, the estimate before the run, the stop without `--approved`, the percentiles in the JSON summary, and per-operation failure attribution.
- `src/operations/service-levels.ts`: the evaluator over usage rows. `evaluateServiceLevels(rows, now, options)` returns the three measures and the symptoms; `formatServiceLevels(report)` prints it; `fifthWorkingDay` counts working days (weekends and a holiday list); `SERVICE_LEVELS` lists the promises. Symptom alerts only: a late close, a failing approval, a cost-per-close jump.
- `test/operations/service-levels.test.ts`: a late close raises `closes-running-late`, a cost jump raises `cost-per-job-jump`, a stuck approval raises `approvals-failing`, and a healthy month raises none.
- `docs/service-levels.md`: the three service levels (close by the fifth working day, approval within a day, cost per close), how each is measured from usage rows, the alert thresholds, what is deliberately not alerted on, and the honest limits.
- `docs/runbook.md`: the five most likely incidents (stuck closes, model outage, approval links, database connections, cost spike), each with how to find it (correlation id, logs, usage), how to stop it (the coordinator's stop switch and the other stop switches in order), how to fix it and what to tell customers; one line on where access is kept.
- `docs/restore-drill.md` and `docs/incident-drill.md`: templates with the commands and placeholders, each with a clearly marked section to be filled only after running it.

## Test results (21 Dec 2026)

- `npx vitest run test/load test/operations`: **2 files passed, 12 tests passed**.
- `npm run typecheck`: clean (`tsc --noEmit`).

## What is not proven yet

- **The real load run at ten times pilot volume, with model calls.** Not run: it spends money and needs my approval and cap. **Review pass (22 Dec 2026):** the load harness runs in-process with memory stores and no model calls, so its numbers are not production evidence, and `docs/load-report.md` stays empty until the real run. `docs/load-report.md` (what held, what broke first, with traces, a fix for each break) is not written. The harness here replays recorded answers, so it proves the harness and the in-process close state machine, **not** Cloudflare Workflows, Durable Objects, Neon connections or AI Gateway under load.
- **The Neon restore.** Not run; `restore-drill.md` has no result.
- **The incident drill.** Not run with a partner or friend; `incident-drill.md` has no result.
- **The status page.** Not set up.
- **Traces and logs tied by correlation id across the platform (OpenTelemetry).** Not done in this task.
- **Alerts wired to a pager.** The evaluator returns symptoms; nothing sends them to a phone yet.
- **Defence 5.** Not recorded.

## NEEDS HUMAN (exactly what I must do)

1. Set a budget cap, approve it, and run the real load test on staging at ten times the pilot volume; then write `docs/load-report.md` and fix what broke first.
2. Run the restore drill on a Neon branch and fill `docs/restore-drill.md`.
3. Run the incident drill with a partner or friend following only the runbook, and fill `docs/incident-drill.md`; fix the runbook where it failed.
4. Set up the status page and link it from the security page.
5. Record Defence 5 and put its link at the top of this file.
6. Answer the ten practice questions on my own first, then record the score and the domains I missed.
7. Write three reflection lines in my own words.
8. Record this step's main decision (the service-level targets and alert thresholds) in `venture/docs/decision-log.md`.
9. Commit, tag `step-35-done`, push (I do it in GitHub Desktop; my AI never does).

## Practice questions

Practice: 10 of 10 (1 A, 2 B, 3 D, 4 C D, 5 B, 6 C, 7 A, 8 B, 9 D, 10 A)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would set the budget cap first and run the real load test on staging at ten times pilot volume with model calls, because the harness here only replays recorded answers and proves the in-process close. I would then write `docs/load-report.md` and fix what broke first. I would also run the restore drill and the incident drill with someone following only the runbook, set up the status page and record Defence 5; none of those is done yet.

## Reflection

1. I learned that making a product work is not enough. A production-ready system also needs load testing, alerts, restore drills, runbooks, and incident response plans. Reliability must be tested before real customers depend on the product.
2. The difficult part was understanding how to prepare for failures before they happen. I understood this by separating monitoring, recovery, and incident response into clear responsibilities.
3. I will explore load-testing tools, monitoring systems, alert configuration, and backup restoration practices.
