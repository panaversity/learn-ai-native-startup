# Step 18: Build the Durable Worker — Notes

**Done when:** a made-up shop's expense and month go from a message to posted entries through the governed door, a crash right after posting never posts twice, and both adapters pass one set of tests.

**Status on 2026-12-28:** built on 2026-12-22 for the whole monthly close, and tested on this computer. The first slice is now missing bills only (step 17): it uses this worker and its door, and its own new parts aren't built. Not deployed, and not tagged: the founder's own review and a paid model run are missing. The rest of this page is as it was on 2026-12-22; later steps closed some of its gaps.

## What was built, in `venture/product/`

- **The worker** (`src/closebook-worker.ts`): one Durable Object per conversation, `company:<id>:conversation:<id>`.
- **Seven tools** (`src/tools/`), each defined once.
- **The governed door** (`src/dsor/`): one pipeline, one port, and the adapters `native-neon` and `fake`.
- **The records** (`migrations/001_core.sql`): forced row-level security on every table, and an audit table the app can only add to.
- **Approval links** (`src/links.ts`, `src/approval-page.ts`): signed, for one person, seven days. Opening one only shows the page.
- **Receipts** (`src/receipts.ts`): kept in R2 under the company's key.
- **`docs/cost-report.md`**: fifty jobs.

The AI wrote all of it, under the founder's general go-ahead.

## Tests

100 tests: 98 pass, and 2 are step 16's expected failures for the other foundation. They were committed before the code, failing.

**Three things changed in the tests afterwards**, none to hide a failure:

1. The two crash tests ring the object's own alarm early. Without that, it recovered by itself in about 30 seconds, which I checked once.
2. A message from the wrong member now gets a refusal as an answer, not an error, so two tests read the answer.
3. One case was added, for an inexact tax amount.

**Broken on purpose, to see the tests notice:**

- A new key on every run, not a saved one: the crash test failed.
- Row-level security letting every row through: the cross-tenant test failed.

**A bug the tests found:** an amount like "60" stopped the program, when it should have been refused.

## Tenant isolation

The company comes from the object's name, set by our code. No tool accepts one: a request naming another shop is refused and recorded. The cross-tenant tests pass on both adapters. Sign-in comes in step 20, so until then the front door offers no way to send a message.

## Which DSoR rules it meets

| Met, with a test | Not met yet |
| --- | --- |
| Decision recorded before the answer, refusals too (EXE-02) | Tamper-evident audit chain (AUD-04b): step 33 |
| Nothing happens if records can't be written (EXE-03b) | Posting and outcome in one transaction (EXE-04a): we look the posting up by its key instead |
| An intent without an outcome is unknown (EXE-04b) | Holding money back for proposals in flight (EXC-02) |
| The app can't change the audit (AUD-04a) | Taking back an approval (APR-04b) |
| Approve only what was shown, once, in time, in person (APR-01c, 04a, 05a, 09) | Events (EVT): step 19 |
| Checked again before posting (APR-03a, 03c) | |
| One close of a month at a time (EXC-01) | |

This isn't a claim of full conformance.

## Known gaps

- **No approved rules.** `ksor build` admits none, so today every expense would wait for the reviewer. The tests use made-up rules, named `test/...`.
- **Receipts are photos only.** The step also asks for PDFs.
- **Questions and approvals are not sent.** They wait in an `outbox` table until step 20.
- **Whoever holds an approval link can use it** until step 20 adds sign-in.
- **A conversation that waits holds up its later messages.** So a month's close has its own conversation, apart from the owner's chat. Step 19 moves the close to a Workflow.
- **The same receipt sent in two conversations at the same moment** could be recorded twice. Step 19's lock per company closes this.
- **An expense nobody approves in time** expires, but the owner isn't told.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | Real kills and a real Postgres; two deliberate breaks were caught |
| Completeness | 7 | No PDF, no paid model, no Neon |
| Founder's judgment | 2 | The design choices are the AI's |

## Open, and only the founder can do it

- [ ] Go through the five mistakes of book lesson 33.8 on this code by hand, and write what you found here
- [ ] Name the choice you are least sure of, and argue it with the AI
- [ ] An Anthropic key in `.dev.vars` and a Neon `dev` branch, for the real cost report
- [ ] Explain in your own words what happens when an owner answers three days later, and when the server crashes right after posting
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
