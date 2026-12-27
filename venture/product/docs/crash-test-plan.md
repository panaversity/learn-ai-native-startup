# Crash-test plan (step 16)

Plan, 20 Dec 2026. **Nothing here has run.** Crash recovery is **not proven** on any
foundation: what exists is code-level replay tests (local) and this plan for the real ones.

## 0. Three levels of crash evidence - kept apart

| Level | What it is | What it proves | What it does NOT prove |
| --- | --- | --- | --- |
| **1. Local injected-exception tests** (this repo, keyless) | A thrown error at a chosen point in our code, with fake records and fake adapters (`test/crash.test.ts`) | Our replay logic under an exception: a saved step does not run twice, the idempotency key returns the saved result, the outbox redelivers | **Not real crash durability.** No process dies, no Durable Object is evicted, no Workflow retries, no network partition. It cannot show that Pi Durable recovers a killed run. |
| **2. Real process termination** (staging) | Terminate the Workflow instance (`wrangler workflows instances terminate`) or restart the DO while a run is in flight | What the platform does after a real stop: does the instance resume, restart or stay dead | Not a crash *during* a step, unless the termination is timed there; not production behaviour |
| **3. Cloudflare staging crash tests** (staging) | Deploy to `ledger-desk-staging` with an injected throw inside a step (`CRASH_AFTER_STEP=post_matches`) and let Workflows retry it | The stack's retry/resume behaviour on staging, with made-up data | Not production durability, not a judgement on the other foundations until the same test runs on them |

Level 1 is allowed now and is implemented. Levels 2 and 3 need the founder's Cloudflare
account and are not run.

## 1. Which workflow stages need crash testing

From `src/workflow/monthly-close.ts`, at each stage boundary and **after a side
effect, before the state is saved** (the double-post window):

- a. after `reconcile` (read-only): the crash should just retry the step.
- b. **after `post_matches`**: the post must not repeat.
- c. after `collect_exceptions`, before `waiting-owner` is saved.
- d. **after `deliver_reports`**: the delivery must not repeat.
- e. after `ownerAnswered` is saved: a redelivered event must be ignored.
- f. during the HTTP start: a second start with the same stable id must find the first.
- g. the outbox consumer failing after its side effect.
- h. the conversation DO turn (covered in code by `worker.test.ts`; repeat on staging).

## 2. Where the interruption is simulated

- **Local (level 1, implemented):** a `WorkflowStore.save` that throws once at a chosen
  state, and an outbox consumer that throws after applying its change. Deterministic, no
  key, no deploy.
- **Staging (levels 2-3, not run):** the `CRASH_AFTER_STEP` flag throwing inside a step
  after the post, or terminating the instance and starting the same stable id again.
- **Never** on production data. Staging branch and made-up records only.

## 3. How to verify the job resumes correctly

- `inspect(company, period)` after the crash shows the **same process id**, earlier steps
  still `done`, and the crashed step with `attempts > 1`.
- A redelivered `ownerAnswered` is ignored (one event).
- A second `start` with the same id returns the same process.
- Evidence: the state JSON before and after, and the Workflow instance status.

## 4. How to verify posting never happens twice

- The adapter counts posts per idempotency key: exactly **1** for the crashed-and-resumed job.
- On the Neon staging branch: `count(*)` of the entry with that key = 1.
- Delivery count = 1, and each outbox event consumed once.

## 5. Logs and evidence to capture

For each crash point: date and time, crash point, Workflow instance id and status
(`wrangler workflows instances describe`), `wrangler tail` output, step attempts, the
idempotency key, posts counted, final state JSON, one-line verdict. Saved in
`venture/evidence/`, never with customer data.

## 6. The same workload on the OpenAI Agents SDK

**The exact persistence/session-recovery implementation being tested.** The SDK's own
**session persistence**: `@openai/agents` (pinned 0.23.x) saves the conversation items
through its `Session` interface (for example a SQLite-backed session) after each turn, and
recovery means loading that session into a new `Runner.run`. The SDK gives an agent loop;
it does **not** give durable step execution or tool-call replay protection - anything like
that is code we write and must be listed as ours. The exact class and method names are
**unverified**: read the installed package before writing the test (the same rule as Pi),
never guess.

**What is compared, on the same workload:**

- The same four stages (reconcile, post, collect, deliver), the same tools, the same
  made-up records, and the same crash points as the Pi run.
- The same measured outcomes: posts, deliveries, events counted, resumed vs restarted,
  step attempts.
- The same guarantee question, stated once for both: *exactly-once side effects* (both use
  the keyed door) and *where the resume point lives* (a Workflow step's saved result vs our
  saved session).

**Fairness rules:** same prompts, tools, data and crash injection; any persistence code we
write for the SDK is part of what we test and is named; if the SDK cannot resume without
our code, that is the finding, recorded - not patched around.

**Claude Managed Agents** is not part of this test; it remains an untested alternative.

## Status

- Level 1 (local injected-exception tests): **implemented in `test/crash.test.ts`** - run it with `npx vitest run test/crash.test.ts` in `venture/product/`.
- Levels 2-3 (real termination, staging crash): **not run** - needs the founder's Cloudflare account.
- The SDK comparison: **not run** - a plan only.
