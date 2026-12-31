# Step 35: Production Ready — Notes

**Defence 5:** *(the founder's link goes here)*

**Done when:** ten times the pilot's shops can close at the same moment, one job can be followed by its ID, trouble a customer would feel rings with the page that says what to do, and a backup has been brought back and checked.

**Status on 2026-12-25:** all of it is built, and tried on one computer with made-up shops. **Nothing here ran on staging, on Neon or with a second person,** and the step asks for all three. There is no deployment: my decision for now.

## What was done

- **Load test:** 50 shops, 200 lines each, everything at once: `venture/product/docs/load-report.md`.
- **One job, followed:** each log line names its job. `npm run trace` shows it as a list and as OpenTelemetry.
- **Service levels and alarms:** three promises, eight alarms on what a customer would feel: `docs/service-levels.md`.
- **Restore:** back to one exact moment, after a mistake made on purpose. 33,206 rows were the same: `docs/restore-drill.md`.
- **Runbook, drill plan, status page:** `docs/runbook.md`, `docs/incident-drill.md`, `venture/status/`.

## What surprised us

- **The load test's best find had nothing to do with load.** When an owner answered all questions in the same moment, the close never went on. 450 tests hadn't seen it, because each one answered politely, one after another.
- The first repair looked like a full success. Part of it was that we had also made the test kinder, so we ran both ways and wrote down both.
- Stopping all work also works while the database is gone. Nobody had ever tried.
- Bringing back a database brings back people and shops that were deleted since. The restore needs its own list of what to do again.

## Tenant isolation

- 850 answers under load, no word of another shop. Each shop had its own word in its books, and 350 answers held it.
- The alarms and the service levels look at one shop at a time, with the Worker's own login. An alarm names no shop in the email.
- The whole cross-tenant suite passes.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Load | 6 | Two real faults found and mended. One computer, no staging |
| Following one job | 7 | From the first call to the closed month. The gateway's part has never been seen |
| Alarms | 7 | One rang in a rehearsal. No email has really been sent |
| Restore | 5 | A real one, checked, with a local Postgres |
| Runbook | 4 | The commands work. No other person has read it |
| Status page | 3 | A page, not online |

## Open, and only the founder can do it

- [x] Decide the service levels, 2026-12-31: our part of a close in an hour, messages in 15 minutes, 99%. At night only another shop's data gets the founder up
- [ ] **The drill** with a partner or friend: `docs/incident-drill.md`. One hour, on your own computer, with the free demo. **This one needs no account**
- [ ] The tabletop at 2 a.m.: begun on 2026-12-31. It showed three holes in chapter 1, now mended: how to tell that data is gone, how long to wait for a step, and what to write to an accountant who asks about a signature
- [ ] Runbook: where access is kept, and who the second person is. No names in the repo
- [ ] Put the status page online, away from Cloudflare
- [ ] Later, with staging: the load test, one restore on Neon, `ALERT_EMAIL`, and a watcher from outside
- [ ] A second AI reviews the code: it is a milestone step
- [ ] **Defence 5,** up to five minutes: the load test running, one job in `npm run trace`, one wall and its test, and one change you made to what the AI wrote
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
