# Step 2: How AI Workers Work

**Done when:** `venture/toolkit/tiny-worker/` runs one tool (`lookupCategories`) in a loop that stops on the model's answer, at five turns or at five cents; one real run's `trace.json` is committed with no key in it; and the tests pass from recorded answers with no key, including one that proves the turn cap stops the loop.

## What I did

- Built `venture/toolkit/tiny-worker/` (TypeScript strict, Vitest, the official Anthropic SDK) with Claude as my developer, at my request:
  - **Tool:** `lookupCategories` returns the chart of accounts of a made-up shop ("Demo Kiryana Store"). Its description says what it does and *when* to call it, with a typed, strict input schema (`kind`: expense, income, asset, liability or all).
  - **Loop** (`src/worker.ts`): sends the task and the tool list; if the model asks for the tool, runs it and sends the result back; stops on the model's answer (`answered`), after five turns (`turn_cap`), when the run's cost reaches five cents (`dollar_cap`), or on any other stop reason (`unexpected_stop`, never treated as an answer).
  - **Trace:** every call's turn, stop reason, tools requested, input and output tokens, cost and time.
  - **Model:** `claude-opus-5-5` at low effort ($4 / $20 per million input / output tokens, checked 9 December 2026). Changeable in one line; the price list is in `src/cost.ts`.
- **Tests** (`test/worker.test.ts`), 4 passing, no key: the tool is called once with a valid input and the loop stops on the answer; the turn cap stops a model that keeps asking for the tool after exactly 5 calls; the dollar cap stops it earlier (2 calls at a one-cent cap); the trace's tokens and cost match the answers.
- **Failing first:** I broke both caps (loop ran to 8 turns, dollar check switched off). The turn-cap test failed ("expected length 5 but got 8") and the dollar-cap test failed ("expected 'turn_cap' to be 'dollar_cap'"). Restored, all 4 pass.
- Until the real run, tests replay `test/fixtures/synthetic-run.json`, which is **hand-written** (labelled synthetic inside the file). The real run saves `recorded-run.json` and the tests switch to it automatically.

## The real run

**Not done yet.** On 9 December 2026 I ran `npm start` on my laptop with my key in the git-ignored `.env`. The API refused the first call: "400 Your credit balance is too low to access the Anthropic API" (no credits on the account yet), so no call was billed and no trace was written. `npm test` passed 4 of 4 on my laptop the same day. **Postponed (my decision, 9 December 2026):** I am working the free way for now and won't buy API credit yet. Until the real run, the tests replay the hand-written answer in `test/fixtures/synthetic-run.json`, which is labelled synthetic. When I do the real run (with credit, or a free API through the academy's zero-cost route), `recorded-run.json` replaces it automatically. After that first failure, Claude made `src/run.ts` print a short error and exit with code 1 instead of a stack trace. Task: "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' and say why."

Trace summary: none yet (real run postponed). `trace.json` is not committed.

## Console workspace and key

- Workspace for this academy: not created (I used the free route; confirmed 11 Dec 2026)
- Monthly spending limit: none set, because no paid Console account is used (free route)
- Key only in `venture/toolkit/tiny-worker/.env`, which `.gitignore` ignores (`.env` and `.env.*`, with `.env.example` allowed). Checked with `git check-ignore`.

## The six words, in my own words

- **Model:** the raw LLM behind the tools.
- **Token:** the numbers found in any words.
- **Tool:** the functions.
- **Agent loop:** the cycle an agent runs; it stops when the task is done.
- **MCP server:** the Model Context Protocol, for any app.
- **AI Worker:** has a role, limits, tools, limitations and a named owner.

## What my worker will and won't do on its own

It **will** look up the shop's categories and *suggest* one, with a reason. It **won't** post anything to the books: it has no tool that writes, and in Ledger Desk the owner says yes before any entry is posted (decision log, step 1). Its categories are a made-up draft until a qualified accountant checks a real chart.

## Gilsdorf round (Claude's end-of-step check, 2026-12-09)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | 4 tests pass and 2 were seen failing when the caps were broken; typecheck is clean. Loses points until a real run's trace exists: so far the happy path is proven only against a hand-written answer. |
| Safety and privacy | 9.5 | No key in any file (`.env` ignored, placeholder in `.env.example`); made-up shop only; both caps are enforced in code, not asked of the model; the worker can only suggest, never write. |
| Clarity | 9 | Each file has one job and a comment on why each part exists; the loop is about 90 lines. |

Still open: the real run and `trace.json` (postponed, my decision), the workspace limit (not set: no paid key in use).

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 4), Q2 (Domain 4), Q5 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

I would set up API credit or a free API before starting, so the real run doesn't get stuck.

## Reflection

- **What I learned:** I learned to build a real-world FDE for small shopkeepers.
- **What was hard and how I got past it:** It was hard for me to find original clients.
- **What I will learn next on my own:** Next I will learn the steps to build a proper system.
