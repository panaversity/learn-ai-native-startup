**Defence 1:** *(link to your recording goes here)*

# Step 06: Measure an AI Worker — Notes

**Done when:** twenty cases with answers set by me and my expert are scored on two models, the held-out score is reported apart, and I can say which model I would choose and why.

**Status on 2026-12-22:** the eval is built and works end to end with a fake model. **There is no real score yet**: the right answers are empty and there is no model key with credit. Not tagged.

## What was done, and by whom

The AI developer built this at the founder's request, in `venture/toolkit/tiny-worker/`:

- `golden/cases.jsonl`: twenty made-up bank lines (15 common, 3 awkward, 2 costly; five held out). `expected` is empty, because the step says the AI must not fill it in.
- `provider.ts` and `promptfooconfig.yaml`: Promptfoo runs the real worker, not a copy of its prompt, on two models side by side. Code checks the category; a judge model grades only the reason.
- `eval/report.ts`: writes `eval-report.md` with the score, each failure, and the cost per case and per job. Held-out cases get their own section, and a run that errored counts as wrong.
- The worker's chart of accounts grew from 6 names to 15, with "Ask a person" so that it needn't guess.

**Checks run:** 12 of 12 tests pass with no key (7 for the worker, 5 for the eval). A full run in a temporary copy, with a fake model and dummy answers, produced both sections of the report. Those numbers mean nothing, so they weren't kept.

## How to finish it

1. With your expert, fill in the 20 answers. `golden/README.md` has the allowed names. Commit them before the first run.
2. Put the key in `.env`, then in `venture/toolkit/tiny-worker/` run `npm run eval`, `npm run eval:held-out` and `npm run report`.
3. Read every failure, and choose a model.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6 | The harness works; nothing has been measured yet |
| Safety and spend | 9.5 | Made-up data, a five-cent cap on each case, the key only in `.env` |
| Clarity | 9 | Short files, and each says why it exists |

## Open, and only the founder can do it

- [ ] The 20 right answers, with the expert
- [ ] The real run on both models
- [ ] Which model I would choose for this job, and why:
- [ ] The quality bar needed before charging, in the decision log
- [ ] A second AI's review (for example Codex), without showing it the grades above
- [ ] Defence 1: record up to five minutes, with your voice, and link it at the top
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
