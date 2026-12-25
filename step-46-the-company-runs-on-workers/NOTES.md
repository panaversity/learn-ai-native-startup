# Step 46: the company runs on workers

**Done when:** two of our own jobs run as workers with tested contracts, each reaches the right person in time, and the founder was away for a real week with a log to show for it.

**Status:** the workers are built and tested. They run nowhere yet, and there was no week away.

## What was done

- **The map:** `venture/docs/operations/bottleneck-map.md`, eight things ranked by what a week would cost.
- **Two workers in the control plane:** `triager` sorts customers' reports, `renewer` sees a trial or a failed payment run out. Their contracts: `product/docs/internal-workers.md`. **The step asks the founder to write these. The AI drafted them.**
- **Our company is a tenant,** named in one setting, `OUR_COMPANY`. Empty means off.
- **A desk** at `/desk`, where a person of ours takes a ticket. If nobody does in time, an alarm rings.
- **The frame for the week away:** `week-away.md`, empty.

`renewer` has no model in it, like our `closer`. It compares dates, and a model would only add mistakes.

## Tests

`test/company/desk.test.ts`: every question of the triage, answers that can't be read, a model that is down, orders hidden in a report, the same report twice, a paused worker, the times, and who is called. All with recorded answers.

**Not measured:** how well a real model sorts.

## What surprised us

- The simplest wall was the one we had. Signed in as our own company, a worker has no customer's row to read.
- The first design copied the report to our desk. Then deleting a shop would have left its words with us. Now the desk holds an ID.
- The academy's words "through the approval mechanism" don't fit whole: our approvals are for entries in books. We used the same door, contract, audit, message and signed-in page.

## Tenant isolation

- Both workers are signed in to our company. A test reads every table for a shop's rows, and finds none.
- Our code, and not the worker, fetches one masked report. The model isn't told which shop it was.
- A shop sees neither our workers nor our desk.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Contracts and walls | 9 | Tests for each worker |
| Escalation | 7 | The right role is written to at once, and an alarm follows. With one founder, the night is open |
| Sorting | 5 | The logic is tested. The model isn't |
| The company without the founder | 0 | Not tried |

## Open, and only the founder can do it

- [ ] Two weeks of the log in `founder-audit.md`, then correct the map
- [ ] Read the two contracts, and make them yours
- [ ] A second person who can stop the service
- [ ] Open our company on the live service, and set `OUR_COMPANY`
- [ ] The week away, and its log
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
