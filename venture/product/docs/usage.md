# What each job used

The table `usage` (`migrations/008_usage.sql`) is where the weekly report gets its numbers. A row is added once and never changed.

| `part` | One row for | Written by |
| --- | --- | --- |
| `model` | Each answer of the model, also a failed one: tokens and price | The worker, after each answer (`src/meter.ts`) |
| `process` | Each close that ended. It uses no model, so its cost is 0 | The Workflow, in the transaction that ends it |
| `review` | Each decision by a person: accepted or corrected, and the minutes, if they said | The door, in the transaction of the decision |
| `call` | Each call from an AI app that did something. Their app pays for its model | The MCP server |

`work` can also be `dream` and `gate`: what learning costs a shop. The gate's row is written by `npm run learning -- record`.

## The founders' brief

Every morning at 6:00 UTC the schedule asks whether last week's brief is there. If not, `src/founder-brief.ts` makes it, keeps it in `founder_briefs` and sends it to `ALERT_EMAIL`. So it comes on Monday, or on the first day that works again. It is sent once.

One page: what is over a limit, what moved most, the week beside the week before, how far shops came, and last month's money. The limits are copied from `venture/docs/metrics.md` and `unit-economics.md`. Change them there first. With no `ALERT_EMAIL` it is only kept.

## One ID per job

A message, a close, or an app's call starts a job and gives it a `correlation_id`. Whatever follows takes it over: the close a message started, the expense that waits for the accountant, the decision, the worker's answer afterwards. A month that is sent back and started again is a new job.

To follow one job through every part: `npm run trace -- <ID> <log file>`, in `service-levels.md`. Or ask the table:

```sql
SELECT at, part, work, cost_usd, outcome FROM usage WHERE correlation_id = '...' ORDER BY at;
```

A call from an AI app has two IDs in its log line: `correlationId` is the job's, and `request` is the call's own, which the person sees as "Reference". Lines that belong to no job, such as a sign-in or sending waiting messages, have no job ID.

## The report

`npm run report` prints the last whole week, with the definitions in `venture/docs/metrics.md`. It reads one shop at a time with the Worker's own login, so there is no login that sees every shop at once. `docs/weekly-report-made-up.md` is a trial with made-up shops.

A shop counts only when somebody sets `companies.counted` by hand, as the tables' owner. The app can't.

## What the rows don't show

- **A model call whose answer never reached us.** If the worker dies while the model writes, the provider may bill it and we have no row. Compare with the provider's bill every month.
- **Pi's own summaries of a very long conversation.** Its hook doesn't report those calls. Our conversations are far too short for one today.
- **A price we don't know** is empty, never 0. The report says how many jobs it left out.
- **The price is the list price** in the installed Pi package, not the bill.
- **What the accountant fixed by hand elsewhere.** We see only "sent back".
