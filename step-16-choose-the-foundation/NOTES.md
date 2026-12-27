# Step 16: Choose the Foundation

**Done when (drafted with my AI, confirm it is yours):** `venture/product/` is set up with the pinned versions and a `CLAUDE.md` that stops my AI guessing APIs; one spec and its failure tests exist; the worker is built on two foundations and each killed mid-run; an economy model is scored on five golden questions; and `venture/docs/foundation-memo.md` prices the choice with my own numbers and says what would change it.

## What I did (with my AI, 19 Dec 2026)

- `venture/product/`: strict TypeScript, Vitest, `CLAUDE.md` with the pins (agents 0.35.x, pi-durable 1.8.x, pi-ai 1.8.x, @openai/agents 0.23.x) and the rule to read the installed Pi docs first; `AGENTS.md` points Codex to it.
- `docs/foundation-comparison.md`: the small worker's spec (one read-only tool: spend from made-up records) and its three failure tests, with what is covered in code and what is not.
- `venture/docs/foundation-memo.md`: cost per job on each foundation, marked estimated; the crash and economy rows say plainly that they are not measured.
- The product core and 67 tests (see steps 18-21).

**20 Dec 2026**

- Checked `venture/product`: **80 tests passed, 8 skipped**; typecheck clean.
- Filled the Claude Managed Agents row in the memo from its published rates ($0.08 per session-hour, only while running, plus tokens; a 10-minute runtime assumed): $5.2208 per job, estimated.

## What is not proven yet

- No crash test on real Pi Durable or the SDK (no deploy), no economy-model score (no key), and the comparison worker was not built twice for real. The memo's numbers are estimated.
- **Review pass (22 Dec 2026):** the OpenAI Agents SDK comparison is a plan only (`crash-test-plan.md` section 6 and the pinned `@openai/agents` version); no SDK worker exists, so the comparison table compares a measured Pi with an unbuilt estimate. Stated here so the memo is not read as a measured comparison.

## NEEDS HUMAN (exactly what I must do)

1. Cloudflare CLI + the pinned packages installed, then build the worker on Pi Durable and on the SDK, kill each mid-run, and record what happened.
2. Set the economy model and score both on five golden questions (a key, spend approved).
3. Read the memo and **decide the foundation** (the draft is the open stack). **Decided 22 Dec 2026: the open stack is confirmed** (decision log); the kill test and the economy-model score below are still unrun and still what would change it.
4. Practice questions; commit, tag `step-16-done`, push.

## Gilsdorf rounds

- **Round 1: 8/10.** Strong: pins, one spec, failure tests, a memo with every number marked. Below 9.5: the kill tests and the economy score have not run.

## Practice questions

Practice: 11/11
Missed: none

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would get the Cloudflare CLI and a model key before writing the memo, so the kill tests and the economy-model score are measured rather than estimated. I would build the comparison worker on both foundations and kill each mid-run, as the step asks. Then I would read the memo and make the foundation decision myself; the draft is still the open stack and the numbers are estimated.

## Reflection

Pending: three lines in my own words.
