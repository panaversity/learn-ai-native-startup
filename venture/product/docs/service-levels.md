# Service levels and symptom alerts

Drafted with my AI (21 Dec 2026). These are drafts of my promises until customers agree to them: the
targets and thresholds are mine to set, not a contract yet.

A **service level** is a promise about a job a customer cares about, measured. A **symptom alert**
fires on what the customer would feel, not on every internal error: a close running late, an approval
stuck, a cost per job jumping. Internal errors are for diagnosis; the alert is for the promise.

## The three service levels

| # | The job the customer cares about | The promise (draft target) | How it is measured from usage rows | Symptom alert |
| --- | --- | --- | --- | --- |
| 1 | The monthly close arrives | 99% of closes finish by the fifth working day of the month | Close jobs = rows with `kind = 'close'` sharing one `job_id`. First row = start, last row = finish. A working day is Monday to Friday, minus holidays. On time = the last row is on or before the fifth working day. | `closes-running-late` |
| 2 | An approval is answered | 95% of approvals are answered within a day | Rows with `kind = 'review'`: `review_minutes <= 1440` is within a day. A row still `outcome = 'pending'` more than a day after `at` is a failing approval. | `approvals-failing` |
| 3 | A close is affordable | The cost per close stays within 1.5x of the earlier median | Sum `cost_micro_usd` per close job. The last five finished closes are compared with the median of the earlier ones (at least three of each). | `cost-per-job-jump` |

The books period is not in a usage row, so for measure 1 the month of the close's first row stands in
for the month being closed. That is a limit, not a design: a close that starts late in a later month
looks late, which is the safe direction.

## The symptom alerts and their thresholds

| Symptom | What the customer feels | Fires when | Severity |
| --- | --- | --- | --- |
| `closes-running-late` | "My close did not arrive on time." | One or more closes finished after the fifth working day | warn at 1-2, page at 3 or more |
| `approvals-failing` | "I approved and nothing happened", or "nobody asked me." | Any approval pending more than a day, or five or more answered and under 80% within a day | warn; page at 3 or more pending over a day |
| `cost-per-job-jump` | Nothing directly, until the bill: it threatens the price and the budget. | The recent five closes average 1.5x or more the earlier median, with at least three recent and three earlier | warn |

Each alert's first move is in [the runbook](runbook.md), by symptom name.

## What we deliberately do not alert on

- **Every logged error.** Retries absorb many errors with no customer harm, and an alert on all of them
  trains people to ignore alerts.
- **A model provider error or an AI Gateway 5xx on its own.** The fallback may absorb it; the alert is
  the late close it causes.
- **CPU, memory or database connections.** These are causes; they help diagnose a symptom, they are not
  one. The load test is where connection exhaustion is found.
- **A single corrected answer.** A reviewer correcting the AI is the system working, not failing.
- **One Workflow step retry.** The step's saved result makes it replay-safe.

## Where it lives and how to run it

- `src/operations/service-levels.ts`: `evaluateServiceLevels(rows, now, options)` returns the report
  and its symptoms; `formatServiceLevels(report)` prints it; `SERVICE_LEVELS` lists the promises;
  `fifthWorkingDay(year, monthIndex, holidays)` is exported for the date rule.
- `test/operations/service-levels.test.ts`:

  ```bash
  npx vitest run test/operations
  ```

- Feed it the usage rows: `readOwnUsage(caller, usageStore)` in the Worker, or the rows behind
  `scripts/weekly-report.ts`. A worked example, the healthy test month (8 closes, 5 fast approvals,
  even cost - made-up data): 100% of closes on time, 100% of approvals within a day, a 1.0x cost ratio,
  no symptoms.
- The holiday list is an option (`holidays: ["YYYY-MM-DD", ...]`), not hard-coded: I supply my country's
  public holidays. Without it a holiday counts as a working day, which makes the promise stricter (more
  closes look late), never looser.
- **Not wired yet:** nothing runs this on a schedule or sends the symptoms to a phone. The evaluator
  returns them; the paging route is mine to add.

## Honest limits

- Usage rows measure model calls, not customer outcomes: a close that never wrote a row is invisible here,
  and a customer would notice it first.
- `review_minutes` is the reviewer's time, not the customer's wait; the pending age covers the wait.
- The cost baseline needs history: a new company has none, and the first weeks can't alert on a jump.
- The thresholds are drafts from one person and no customer has agreed to any of them.
