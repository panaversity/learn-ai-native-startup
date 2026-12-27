# Step 44: Releases and Typed Tools

**Done when (draft written with my AI from the step README - confirm or rewrite in your own words):** candidate states and immutable releases are recorded per company and for the shared layer, a canary runs on about one assignment in ten with automatic rollback when it does worse and a manual rollback in one command, one repeated activity is built as a typed tool the worker uses instead of reasoning, a learning budget with stop rules exists, and `docs/learning-report.md` reports the verified autonomy rate and cost per accepted result.

## Practice questions

Practice: 10 of 10 (1 D, 2 C, 3 A, 4 B, 5 B D, 6 A, 7 C, 8 A, 9 C, 10 D)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## Reflection

1. I learned why immutable releases, canary deployments, rollback procedures, and typed tools matter. I also understood that a learning budget helps control how much experimentation happens in a production system.
2. Understanding how release management and learning systems connect was challenging. I approached it by separating deployment safety from experimentation and tool reliability.
3. I will explore versioned releases, canary testing, rollback strategies, and typed tool interfaces.

## Build notes: the agent side of step 44

**What was built.** Under `venture/product/src/releases/` (new folder):

- `types.ts`: the candidate states (`proposed`, `gated`, `approved`, `released`, `retired`) and their legal moves (no skipping the gate or the person's approval); a release scope that is one company or the shared layer, never both; a strict manifest of the lesson, skill and rule versions the worker reads, with the candidates it came from, the gate report and who approved it; an immutable, numbered release, deep-frozen, and a `ReleaseSeries` that numbers each company and the shared layer on its own line and only ever appends.
- `canary.ts`: deterministic FNV-1a assignment (about one assignment in ten at the default share), scoped per company (another company's assignment is refused, not served), an exact comparison of the verified autonomy rate and of cost per assignment against the current release (cross-multiplication, so no rounding decides), an automatic rollback decision on a drop, and a manual rollback in one call.
- `budget.ts`: a per-company, per-period learning budget with a cap in exact minor units (bigint, never a float), a cap that is never crossed, and stop rules: dream no more when the cap is spent, and pause after a run of rounds that did not improve results; one improvement resets the run.
- `typed-tool.ts`: `add_days`, date arithmetic with a Zod input and output that calls no model and needs no caller or dependency, written with `satisfies ToolDefinition` so it goes through the one tool registry shape without a second definition.
- `index.ts`: re-exports the four modules.

Tests under `venture/product/test/releases/` (new folder): `types.test.ts`, `canary.test.ts`, `budget.test.ts`, `typed-tool.test.ts`.

**Checks run.** `npx vitest run test/releases`: 4 files, 39 tests, all passed. `.\node_modules\.bin\tsc --noEmit`: clean. Nothing outside `src/releases/`, `test/releases/` and this file was changed; `src/tools/registry.ts` was not touched.

**DECIDED (founder, 22 Dec 2026) - the numbers are the defaults kept:**

- The canary share: **10%** (`DEFAULT_CANARY_SHARE_PERCENT`), recorded in the decision log.
- The rollback policy: **30 minimum assignments, 0 bps autonomy tolerance, roll back on a cost increase** (`DEFAULT_CANARY_POLICY`).
- The learning budget: **patience 3 non-improving rounds** (`DEFAULT_STOP_RULES`); the period cap is set per company per month at deploy.
- The typed-tool spec: **no typed tool is approved yet.** `add_days` stays a worked example, not a registered tool.

**What is left.**
- A real release of an approved step 43 lesson to a made-up company, with the canary's comparison shown.
- Wiring: having the worker read a release's manifest, and registering the approved typed tool in `src/tools/registry.ts` (deliberately not changed here).
- The typed tool the founder specifies in `venture/product/docs/typed-tools/`, its tests from that spec, the golden set before and after (Promptfoo), and the founder's approval.
- `docs/learning-report.md`: the verified autonomy rate and cost per assignment before and after, from measured numbers only, saying how many assignments they rest on and whether learning paid for itself.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would make the canary share, rollback policy and learning budget decisions first and log them, because ten percent and the other defaults are only starting points. I would then wire the worker to read a release's manifest and do a real release of an approved step 43 lesson to a made-up company with the canary comparison shown, since nothing outside the new folder was touched. I would also write the typed-tool spec myself and run the golden set before and after, then fill `docs/learning-report.md` from measured numbers only.
