# Step 23: Long Work in the Chat: Tasks, Events and Confirmations

**Done when (drafted with my AI, confirm it is yours):** `start_close` starts the step 19 Workflow with the tenant envelope and returns a task handle at once, `tasks/get` and the `get_job_status` fallback report the same status for the caller's own company only, events go through a queue to subscribers of the same company and carry no record contents, `approve_close` asks for confirmation and changes nothing until it gets one, a sealed `requestState` replayed by another person, for another company, with changed arguments or after expiry is refused, the two-call fallback works, and a reviewer demoted mid-run stops the Workflow before the approval.

## What I did (with my AI, 20 Dec 2026)

- `src/tasks/tasks.ts`: the task service. The Workflow's stable process id is the task handle; `start_close` returns a handle at once; `tasks/get` refuses any handle not prefixed with the caller's company (not found, never confirming another company's task exists); `get_job_status` is the fallback by period; `cancel` stops it. Status maps the Workflow state (running → working, waiting → input_required, done → completed, timed-out/stopped → failed). The current role is re-read before starting.
- `src/events/events.ts`: the strict event schema (ids and a fixed summary only), `closeEventFor(state)`, a queue, and a bus that delivers each event only to subscribers of the event's company. Publishing never waits on a subscriber.
- `src/confirmations/confirmations.ts`: canonical argument hashing, an HMAC-sealed `requestState` bound to company, person, tool, arguments and expiry; one-time claim; the six-digit two-call fallback; and the person's current role re-checked at the moment of deciding.
- `src/workflow/monthly-close.ts`: `stopped` status, `startedBy` on the state, `cancel`, and `reviewed(..., reviewer)` re-checking the reviewer's authority before the delivery step (a removed or demoted reviewer stops it with a reason).
- `src/tools/registry.ts`: `start_close`, `get_job_status`, and `approve_close` now returns a confirmation request first and acts only with the sealed state or the fallback code. `callTool` catches errors and returns a coded refusal instead of crashing the handler.
- `src/mcp/server.ts`: `tasks/get` and `tasks/cancel`.
- `docs/long-work.md`: the long work, the events, every irreversible action with its question, and three TO CONFIRM decisions.
- Tests in `test/long-work/` (8): handle at once with the tenant envelope; same status from both paths and nothing for company B; events only to the same company, after drain, with no contents; the strict event schema; confirmation first and nothing approved before it; replay by another person/company/arguments/after expiry, a forged seal and a reused code; the two-call fallback; demotion mid-run stops before delivery.

## What is not proven yet

- No real host run: the Tasks, Events and elicitation flows have not been exercised in Claude or ChatGPT, so no `claude.png` / `chatgpt.png` exists.
- The queue is in memory; the Cloudflare Queue and the Durable Object-backed confirmation store are deploy-time pieces.
- **Review pass (22 Dec 2026):** the confirmation service proves the sealed state belongs to the caller, the tool and the arguments, but it cannot tell whether the person or the model sent the sealed state back; the person's confirmation is enforced by the host's elicitation UI, not by a separate person-only channel. A deployment must not return `requestState` to the model.

## NEEDS HUMAN (exactly what I must do)

1. ~~Decide the three TO CONFIRM items in `docs/long-work.md` and log them.~~ Decided 22 Dec 2026: in-chat confirmation 10 minutes (the signed link stays 7 days); only `approve_close` confirms; events go to every company subscriber.
2. Deploy to staging, start a long job, follow it, and approve it through the confirmation in Claude and ChatGPT; note which fallback each app needed; save `claude.png` and `chatgpt.png`.
3. Practice questions; commit, tag `step-23-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 9/10.** Strong: sealed state bound to everything that matters and claimed once, the task cannot be read across companies, events carry no contents, and the mid-run demotion is tested. Below 10: no host run, and the React/screen choice from step 22 still affects how the confirmation is shown.

## Practice questions

Practice: 10 of 10 (1 B, 2 D, 3 A, 4 C, 5 B C, 6 D, 7 A, 8 D, 9 C, 10 A)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 10 of 10).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would deploy to staging and run a long job in Claude and ChatGPT earlier, so I learn which fallback each app needs instead of only testing the flows in code. I would decide the three TO CONFIRM items in `docs/long-work.md` before building on them. I would also replace the in-memory queue with the Cloudflare Queue and the Durable Object-backed confirmation store as part of the step, not after it.

## Reflection

1. I learned how to handle long-running tasks using Cloudflare Workflows, task handles, status checks, and events, while keeping important actions secure through sealed confirmations.
2. The hardest part was understanding how approval works when a task pauses and how the server verifies the person's current role. I got past it by following the confirmation flow step by step.
3. Next, I will independently explore durable task execution, event-driven updates, and secure approval patterns for reliable AI applications.
