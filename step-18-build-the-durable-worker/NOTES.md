# Step 18: Build the Durable Worker — Notes

**Done when:** a made-up shop's expense and month go from a message to posted entries through the governed door, a crash right after posting never posts twice, and both adapters pass one set of tests.

**Status on 2026-12-28:** built on 2026-12-22 for the whole monthly close, and tested on this computer. The first slice is now missing bills only (step 17): it uses this worker and its door, and its own new parts aren't built. Not deployed, and not tagged: a paid model run is missing, so the cost report rests on estimates. The rest of this page is as it was on 2026-12-22; later steps closed some of its gaps.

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
| Founder's judgment | 5 | The founder chose when an accountant must say yes, and who. The other design choices are the AI's |

## Open, and only the founder can do it

- [x] Go through the five mistakes of book lesson 33.8 on this code by hand: see below
- [x] A design choice, chosen before the AI argued: an accountant's yes only for a doubtful or large bill
- [ ] An Anthropic key in `.dev.vars` and a Neon `dev` branch, for the real cost report
- [x] Explain in your own words what happens when an owner answers three days later, and when the server crashes right after posting
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-28, as the founder reports. Domains of misses: none
- [x] What you would do differently

## The founder's review: the five mistakes of lesson 33.8

On 2026-12-28 the AI picked out the lines and asked one question about each. The founder read them and answered. It covers those lines, not the whole code. A first set of answers described the lesson and not our code, so it wasn't used.

| # | Mistake | Lines read | What the founder found |
| --- | --- | --- | --- |
| 1 | A Pi API that doesn't exist | The four Pi calls the worker makes | None of the lesson's invented names |
| 2 | A side effect in a "safe" tool | `record_expense` in `src/tools/acting.ts` | The key is saved with memo before `propose` is called |
| 3 | Code that keeps the object awake | The `sleep` return in `src/closebook-worker.ts` | The worker sleeps, and doesn't stay awake. *(The AI searched that file and the tools for timers and loops: none)* |
| 4 | Trusting a signal | The checks in `src/approval-page.ts` | If Bilal opens Ali's link, the members don't match, and he is refused. He can't approve in Ali's name |
| 5 | Shared state between conversations | The constants above the worker's class | No shop's name, amount or bill in them: only fixed values, a helper and a pattern |

*(Ali and Bilal are made-up names.)*

## How it works, in the founder's words

- **The owner answers three days later:** the worker sleeps until then, with no polling and no cost. When the approval comes by signed link, it goes on from its saved turn, not from the start.
- **The server crashes right after a cost is recorded:** the idempotency key was saved with `api.memo()` before the outside call, and is sent with it. After the restart the worker sends the same key, the other side says it is already done, and nothing is recorded twice.

*AI's note: right in what matters. Two details of ours: an owner answers a question with a message, and the signed link is for the reviewer's approval. And the link only wakes the worker, which then reads the decision from the database.*

## What I would do differently

Before marking a tool `replay: "safe"`, I would ask myself whether it changes anything outside, and whether its key is saved with memo before the call.

## Reflection

- What I learned: what a durable worker really means. A side effect isn't repeated after a crash, and waiting is free, because it sleeps and doesn't poll.
- What was hard and how I got past it: finding a side effect hidden in a "safe" tool, because the tests pass. So I wrote two questions for each tool: does it change anything outside, and is the key saved before the call?
- What I will learn next on my own: to use the checklist of lesson 33.8 on the code myself, above all polling, shared state at module level, and where a signal's `by` comes from.
