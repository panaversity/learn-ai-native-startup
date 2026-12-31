# Service levels

What we promise about the jobs customers care about, and what wakes us. **The founder decided the numbers on 2026-12-31.** They are looked at again after three real closes, and before a contract names one.

| Promise | Target | Counted from |
| --- | --- | --- |
| Our own part of a close takes under an hour in all, without the time it waits for the owner or the accountant | 99% of closes | when the case file says each status began, joined to the `usage` row of the close |
| A question, a reminder or an approval goes out within 15 minutes | 99% of messages | `outbox`. One that never went out counts as late |
| A close that ended didn't end because of a fault of ours | 99% of closes | `jobs`, joined to its `usage` row |

```bash
npm run service-levels
```

It reads 28 days, one shop at a time, with the Worker's own login. Only shops that count: `-- --made-up` shows the others, and says so.

**Why not "closed by the fifth working day"?** That is what a shop wants, and most of it is waiting for people. We measure the days to close in the weekly report. We can't promise what an owner answers.

**What 99% means with few closes:** with two shops, one bad month is far below it. Look at the count, and at each miss by itself. The share says something from about a hundred closes on.

## What rings

Every ten minutes the worker looks for what a customer would feel, shop by shop. One email for each kind of trouble in an hour goes to `ALERT_EMAIL`, however many shops have it. It names a chapter of the runbook, and never a shop's name or a record. The same trouble is told again after a day.

| Alarm | Rings when | Runbook |
| --- | --- | --- |
| `database` | the database can't be reached, twice in a row | 1 |
| `late_message` | a message has waited for half an hour | 2 |
| `lost_work` | a piece of work failed six times | 2 |
| `stuck_close` | a month is in our hands for an hour | 3 |
| `failed_close` | a close ended with a fault | 3 |
| `unknown_result` | we don't know whether something was booked | 3 |
| `no_approvals` | an accountant was refused three times | 3 |
| `late_deletion` | a shop left over 90 days ago, and its books are still here | 8 |
| `dear_jobs` | jobs cost three times what they cost last week | 4 |
| `worse_release` | people corrected a new set of lessons more often, and code took it back | 5 |
| `late_ticket` | nobody of ours took what our own workers handed over, in time | 6 |

**At night (the founder, 2026-12-31):** an alarm waits until the morning. Only one thing gets the founder up: somebody may have seen another shop's data, chapter 5. **No alarm can tell us that by itself.** It would come as a customer's message, so until something watches the inbox at night, we would hear of it in the morning.

**What doesn't ring:** a single error in a log, a retry that worked, an owner who doesn't answer. Those need no person at night.

**Who watches the watcher?** `GET /health` says `{"ok":true}` only if the database answers and the ten-minute look has run in the last half hour. A service outside Cloudflare must ask it every few minutes and call the founder. That isn't set up: `deploy.md`.

## Follow one job

Each line in our log names its job, in the worker, the close, the queue, the door and the connector. The gateway gets the same ID as `job`.

```bash
npm run trace -- <correlation ID> <log file> --otlp trace.json
```

This is one close from the load test of 2026-12-25, shortened. The shop is made up:

| After | Part | What | Took | How it went |
| --- | --- | --- | --- | --- |
| 0.00 s | api.tool | start_close | 833 ms | ok |
| 1.88 s | close.step | read and match the month | 2155 ms | |
| 4.76 s | close.step | ask the owner | 560 ms | |
| 18.60 s | work | event | 1465 ms | |
| 33.43 s | close.step | decide on the entries | 2347 ms | |
| 38.88 s | door | decision close_month | | REQUIRE_APPROVAL |
| 44.83 s | door | transition close_month | | APPROVED |
| 48.41 s | close.step | post | 2681 ms | |
| 50.07 s | door | decision close_month | | ALLOW |
| 50.11 s | door | intent close_month | | EXECUTING |
| 51.07 s | door | outcome close_month | | COMMITTED |
| 51.51 s | close.status | closed | | |

`--otlp` writes OpenTelemetry's own format, with the correlation ID as the trace ID. Any tracing tool should read it. **We tried it with none yet.**

**Why not Cloudflare's own tracing?** It keeps the address of each request, and some of ours hold a signed link. And a close waits for days, over many requests, which it would show as many traces.
