# Step 19: Workers Delegate, Workflows Execute — Notes

**Done when:** a shop's month closes from start to signed as one durable process that starts once, waits days for people, survives a crash, and leaves a case file a new worker can pick up.

**Status on 2026-12-28:** built and tested on 2026-12-22 for the whole monthly close, with a made-up shop. The founder chose a Workflow for the smaller slice too, and that one isn't built. The founder's part is done. The run on a Neon `dev` branch is missing. Not deployed.

## What was built, in `venture/product/`

| Job | Mechanism | Where |
| --- | --- | --- |
| Talk with a person | Durable Object | `src/closebook-worker.ts` |
| Close one month | Workflow | `src/closing/monthly-close.ts` |
| Pass on our own events, and scheduled starts | Queue | `src/events.ts` |
| Start closes that are due, resend what a crash left | Schedule | `src/events.ts` |
| Budget, lock per company and month, stop switch | One coordinator object | `src/coordinator.ts` |

- **The process** matches the bank lines in code, asks the owner about the rest, reminds twice, asks the reviewer to sign, posts, and tells the owner. No model takes part in it.
- **The case file** (`src/closing/case-file.ts`, `migrations/002_process.sql`) is append-only. The code decides each record's origin; the worker's own notes are always `inferred`.
- **The bank feed door** (`/events/<company>/bank-feed`) checks a signature made with that company's own key, no older than five minutes.

The AI made the design choices and wrote the code, under the founder's general go-ahead. The step asks the founder to choose the mechanisms first, which they did on 2026-12-28, after it was built.

**The process ID** is `company_<id>_close_<yyyy-mm>_<run>`. Cloudflare allows no colons in it. The run number lets a month that was sent back start again.

## Tests

131 tests: 129 pass, and 2 are step 16's expected failures. The first version of the new ones was committed before the code, failing.

**Changed after the code was written:**

- Added: text from an email, a document settled once, and one receipt arriving twice at the same moment.
- Made stricter: the test for our own events (see below).
- Corrected: the schedule test called the handler with one argument too many.

**Broken on purpose, to see the tests notice:**

| Break | Result |
| --- | --- |
| A random process ID | 2 tests failed |
| One signing key for all shops | The signature test failed |
| Ignoring the stop switch before posting | The stop test failed |
| Acting on our own event every time | **No test failed at first.** The message's own ID hid it. The test now checks it directly, and fails |

**A bug the tests found:** the in-memory adapter recorded one receipt twice when two arrived together.

## One full run

`workflow.png` shows the step history of one close, run with `wrangler dev` and a local Postgres. It started from the schedule and ended closed. I typed the owner's answers straight into the database, because the customer door comes in step 20. No rules are approved yet, so two of the three lines were left open for the reviewer.

## Tenant isolation

- The process ID, the lock, the budget and every event carry the company.
- One shop's signature is refused for another shop, and so is an event that names a company in its body.
- One shop's owner can't answer another shop's question.
- The new tables have forced row-level security. One table, `close_schedule`, can be read across companies, because the schedule needs it. It holds only a company ID, a member ID and a day.

## Known gaps

- **No email channel yet.** The email test files the email's text itself.
- **Lines that arrive late:** the owner isn't asked about lines that come in after the questions went out. They go to the reviewer as open.
- **A line that arrives after the reviewer was asked** voids the approval, and a person must start the month again.
- **The budget counts messages, not dollars,** until step 29.
- **Nobody can press the stop switch from a screen.** It is a method in the code until the operator's console exists.
- **Cloudflare keeps each step's result,** which includes bank references. Deleting a customer must cover this: step 30.
- **Events that fail five times** go to a second queue that nobody watches yet: step 35.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | Real Postgres and the Workflows runtime; four deliberate breaks, all caught in the end |
| Completeness | 8 | No Neon run, no email channel |
| Founder's judgment | 6 | The founder chose and explained the Workflow for missing bills. The other mechanisms are the AI's choice |

## Open, and only the founder can do it

- [x] Choose the mechanism yourself, for the search for missing bills: a Workflow, against the worker or a daily schedule. The other rows of the table are the AI's choices
- [x] A Neon `dev` branch (2026-12-28, empty)
- [ ] Run the migrations on it, and one full close
- [x] Explain in your own words why starting a close twice starts it once
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-28, as the founder reports. Domains of misses: none
- [x] What you would do differently

## Why starting twice starts it once, in the founder's words

Every job's ID is made from the shop and the month, such as `company_ali_close_2026-12_1`. When it is started again with the same ID, the system finds the process that is already there and doesn't make a new one. So the second start becomes a lookup, not a second close.

## What I would do differently

I would put work that takes days, such as reminders and the list, into a Workflow from the start, and not leave it to the worker's chat memory.

## Reflection

- What I learned: a stable ID for each process, from the shop and the month, makes a second start harmless. With an outbox, the change in the database and the event happen together.
- What was hard and how I got past it: understanding where a workflow goes on after a crash. So I read the run history (retries, waiting, not started) as evidence.
- What I will learn next on my own: checking a webhook's signature, and corrections in a case file that supersede and never edit or delete.
