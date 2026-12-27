# Runbook: Ledger Desk

Drafted with my AI (21 Dec 2026). **Not drilled yet**: the drill record is [incident-drill.md](incident-drill.md),
and this runbook changes after every drill and every real incident. Someone who is not me should be able to
follow it.

**Where access is kept:** in my password manager and the Cloudflare, Neon and Stripe dashboards, signed in
with my account; the vault item names live there, never in this repo.

## Demo mode (staging only)

`DEMO_MODE=staging` uses fixed demo tokens for made-up companies. **Turn demo mode off** (and have
Better Auth in place) **before any real data or pilot touches staging.** With any other value the
deployed Workers already refuse demo tokens (`403 demo-disabled`; proven live on 19 Dec and by
`test/demo-connector.test.ts`), but that refusal is not a substitute for removing the variable in
the dashboard.

## First five minutes

1. **Open an incident note.** Date and time, who is on call, and one sentence of what a customer sees.
2. **Stop the bleeding** (see [the stop switches](#the-stop-switches-in-order)). Stopping is cheaper than a
   wrong close.
3. **Check the scope.** One company or many? The usage table answers it:

   ```sql
   select company_id, count(*) as calls, sum(cost_micro_usd) as micro_usd
   from usage where at > now() - interval '1 hour'
   group by company_id order by calls desc;
   ```

4. **One person talks to customers.** Everyone else fixes. Never promise a time or a number before the
   cause is known.
5. **Write down every command and its result** in the incident note. Logs are evidence; customer content is
   not.

Run database queries with the owner connection from the vault (`psql "$DATABASE_URL"` in bash, or
`psql $env:DATABASE_URL` in PowerShell). The Worker itself runs as `ledger_worker` under forced row-level
security. Never paste customer data into a chat, a ticket or this file.

## Following one job

Every job has one correlation id (`job-...`), from `newCorrelationId()` in `src/usage/usage.ts`. It is on
every usage row of that job, on the worker assignment (`correlationId`, `src/platform/control-plane.ts`),
in the Worker's log lines and in the close's records. Customer content is never logged; the id is safe to
share with a customer.

```bash
# 1. The usage rows: what the job called, what it cost, how it ended.
psql "$DATABASE_URL" -c "select id, kind, model, fallback_from, cost_micro_usd, outcome, at from usage where job_id = '<JOB_ID>' order by at;"

# 2. The logs, filtered by the id. The agent runs this; I approve it.
npx wrangler tail ledger-desk-prod
#    ... then filter the output for <JOB_ID>. Staging is ledger-desk-staging.

# 3. The Workflow instance: the process id is company-<COMPANY_ID>-close-<YYYY-MM>.
npx wrangler workflows instances list monthly-close
npx wrangler workflows instances describe monthly-close <INSTANCE_ID>

# 4. The case file: the matter and every record, oldest first.
psql "$DATABASE_URL" -c "select seq, kind, origin, occurred_at, recorded_at, text from case_records where company_id = '<COMPANY_ID>' and matter_id = '<MATTER_ID>' order by seq;"
```

No id yet? Ask the customer for the close month or the approval they used, then find it:

```sql
select distinct company_id, job_id from usage
where at > now() - interval '7 days' order by company_id, job_id;
```

## The stop switches, in order

Use the smallest one that stops the harm.

1. **One company's close: the coordinator's stop switch.** `Coordinator.stop(companyId)` in
   `src/workflow/coordinator.ts` (step 19). `MonthlyClose` checks it before each step: a running step
   finishes, the next never starts. The flag is `stopped` in the coordinator Durable Object's storage.
   **Today there is no admin route to flip it in production**; if you cannot run it, use switch 2 and
   write down that you did. (A route is a gap this runbook names until I add one.)
2. **One Workflow instance:** terminate it.
   `npx wrangler workflows instances terminate monthly-close <INSTANCE_ID>`
   (the customer-facing equivalent is the owner's `POST /close/terminate?id=<INSTANCE_ID>`).
3. **New work platform-wide:** suspend the worker in the control plane
   (`ControlPlane.suspend(workerId)` in `src/platform/control-plane.ts`), so `assign` routes nothing new.
4. **The whole Worker:** roll back to the previous version in the Cloudflare dashboard. Record the
   current version id first; the previous id is in [deploy.md](deploy.md).

A finished close is never rewritten: stopping only affects work that has not finished.

## Incident 1: closes stuck or late

**Symptom alert:** `closes-running-late`. **The customer feels:** the close did not arrive by the fifth
working day.

**Find it**

- The job's usage rows and the Workflow instance (see [Following one job](#following-one-job)): is it
  running, waiting for the owner, waiting for a review, or dead?
- The coordinator: is the company stopped, and what is left of its budget?
  `Coordinator.isStopped(companyId)` and `Coordinator.budget(companyId)` (in code), or the
  `COORDINATOR` Durable Object's `/status`, which returns `{ budget, stopped, cap }`.
- The saved steps: `inspect(companyId, period)` shows each step's status and attempts. A step attempted
  many times is a loop; a step pending since yesterday is a crash or a stop.

**Stop it**

- Stop switch 1 (`Coordinator.stop`), or terminate the instance (switch 2) if a step is looping.

**Fix it**

- Budget spent: decide on purpose whether to add budget (`setBudget`) after reading the spend. Never raise
  it just to make the error go away.
- Review never came: the review timeout path (`expireReview`) ends it with a clear state; then ask the
  reviewer.
- Model down: incident 2. Database errors: incident 4.
- Restart from the same stable id: a second `start` finds the first process, and saved steps never run
  twice. Do not delete the process to "start clean".

**Tell customers**

> Your close for <MONTH> is delayed. Nothing has been posted twice and no numbers have changed. We are
> working on it and will send the close by <DATE> or tell you sooner.

## Incident 2: the model is down or failing

**Symptom:** closes fail or stall at model steps; AI Gateway shows errors; usage rows show which model each call used.

**Find it**

- The Worker logs and the AI Gateway dashboard: which model, which activity, which error code.
- Usage: `select kind, model, count(*) as calls, sum(cost_micro_usd) as micro_usd from usage where at > now() - interval '1 hour' group by 1,2 order by calls desc;`
- Whether it is one model or the provider: try the configured fallback on a made-up company first.

**Stop it**

- Nothing to stop if it fails closed and the coordinator budget holds. If it retries in a loop, stop the
  company (switch 1) or terminate the instance (switch 2).
- Check the budget: failed calls can still cost.

**Fix it**

- Route the activity to the fallback model (the model router, `src/platform/model-router.ts`), re-run the
  evals before trusting it, then restart the same close from its saved step.
- Never skip a failed step to "get the close out": the step's result is what the next step and the review
  rely on.

**Tell customers**

> Your close is delayed because our model provider had an outage. Your books are safe; we will send the
> close as soon as it is reviewed.

## Incident 3: approval links do not work

**Symptom alert:** `approvals-failing`. **The customer feels:** "I approved and nothing happened", or
nobody asked them.

**Find it**

```sql
select company_id, intent_id, claimed_at, reviewer_user_id, decision, decided_at
from approvals where decision is null order by claimed_at;
```

- In the logs, look for `already-used`, `expired-session`, `wrong-company` or `forbidden` around the time.
- The sealed confirmation is bound to company, person, tool, arguments and expiry, and is claimed once
  (`src/confirmations/confirmations.ts`). A link opened twice fails on purpose.

**Stop it**

- Don't re-send the same link: a used token is a signal, not a glitch. If many approvals are stuck, stop
  the closes (switch 1) so no close waits forever.

**Fix it**

- Issue a new sealed confirmation for the same intent (a new token) after checking the intent is still
  wanted and the person is still a member with the right role. Never reuse or extend an old token.
- Check the approval base URL and that the message reached the right person.

**Tell customers**

> The approval link you got has expired. Here is a fresh one; it works once. Nothing was posted without
> your approval.

## Incident 4: database connections exhausted or Neon errors

**Symptom:** Workers log connection or Postgres errors; every close slows down at once; the load test's
first break is the guide. **The customer feels:** closes late or stuck.

**Find it**

- The Worker logs (`too many connections`, timeouts) and the Neon dashboard (connections, compute).
- The database, as owner:

  ```sql
  select usename, state, count(*) from pg_stat_activity group by 1,2 order by 3 desc;
  ```

- Is it one Worker version, one Workflow burst, or everything? Check whether a deploy or the busiest
  morning coincides.

**Stop it**

- Reduce the burst: stop closes (switch 1) or terminate the stuck instances (switch 2), so the pool can drain.
- Do not raise the connection limit before knowing what holds the connections.

**Fix it**

- Use the pooled connection string, close connections in `finally`, lower Workflow concurrency, and retry
  with backoff. Then run one close on staging and watch the connection count.
- A migration is never run on production while connections are exhausted.

**Tell customers**

> Closes are slow right now. Your data is safe and no close will post twice. We will send yours when the
> system is healthy.

## Incident 5: cost spike

**Symptom alert:** `cost-per-job-jump`. **The customer feels:** nothing yet; the bill and the budget do.

**Find it**

```sql
select job_id, count(*) as calls, sum(cost_micro_usd) as micro_usd
from usage where at > now() - interval '24 hours'
group by job_id order by micro_usd desc limit 20;
```

- One job or all? A loop (many calls for one job), a fallback chain, a bigger prompt, or a model change.
- The coordinator budget: how much is left, and is it draining?

**Stop it**

- Stop the company (switch 1) and lower its budget (`setBudget`). If it is platform-wide, suspend the
  worker (switch 3).

**Fix it**

- Fix the loop or the prompt, then run one made-up job with a small cap and compare its cost with a normal
  close. Update the cost model with the measured number.

**Tell customers**

> Nothing to say until the cause is known, unless a close was delayed. Then: "Your close is delayed; there
> is no change to your price."

## If you suspect another company's data was seen

Stop everything (switches 1-3: stop closes, terminate instances, suspend the worker), keep the logs, and do not roll back the Worker until they are saved. Page me. Do not investigate by browsing another customer's rows. Row-level security and the cross-tenant suite (`test/cross-tenant/`) are the guards; if one failed, it is a data incident: find which rows, tell the affected companies, and take legal advice before publishing anything.

## After every incident

- [ ] The incident note has the timeline, the cause, the fix and the customer messages sent.
- [ ] A test now covers what failed (or a reason it cannot).
- [ ] This runbook is updated where it was wrong or missing.
- [ ] The decision goes in `venture/docs/decision-log.md`.
- [ ] The drill is repeated before the next busiest morning.
