# Step 19: Workers Delegate, Workflows Execute — Notes

**Done when:** a shop's month closes from start to signed as one durable process that starts once, waits days for people, survives a crash, and leaves a case file a new worker can pick up.

**Status on 2026-12-22:** built and tested on this computer with a made-up shop. Not deployed, and not tagged: the run on a Neon `dev` branch and the founder's own part are missing.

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

The AI made the design choices and wrote the code, under the founder's general go-ahead. The step asks the founder to choose the mechanisms first, so this part is still open below.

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
| Founder's judgment | 2 | The mechanisms are the AI's choice |

## Open, and only the founder can do it

- [ ] Choose a mechanism for each job yourself, compare with the table above, and argue one of them
- [ ] A Neon `dev` branch, and one full run on it
- [ ] Explain in your own words why starting a close twice starts it once
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
