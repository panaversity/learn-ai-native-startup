**Defence 1:** *(link to your recording goes here)*

# Step 06: Measure an AI Worker — Notes

**Done when:** twenty cases with answers set by me and my expert are scored on two models, the held-out score is reported apart, and I can say which model I would choose and why.

**Status on 2026-12-28:** the eval is built, and the founder set the 20 right answers before any run. **There is no real score yet**: the run waits on a model key with credit. Not tagged.

## What was done, and by whom

The AI developer built this at the founder's request, in `venture/toolkit/tiny-worker/`:

- `golden/cases.jsonl`: twenty made-up bank lines (15 common, 3 awkward, 2 costly; five held out). The founder gave every right answer on 2026-12-28. The AI only typed them in, and suggested none.
- `provider.ts` and `promptfooconfig.yaml`: Promptfoo runs the real worker, not a copy of its prompt, on two models side by side. Code checks the category; a judge model grades only the reason.
- `eval/report.ts`: writes `eval-report.md` with the score, each failure, and the cost per case and per job. Held-out cases get their own section, and a run that errored counts as wrong.
- The worker's chart of accounts grew from 6 names to 15, with "Ask a person" so that it needn't guess.

**Checks run:** 12 of 12 tests pass with no key (7 for the worker, 5 for the eval). A full run in a temporary copy, with a fake model and dummy answers, produced both sections of the report. Those numbers mean nothing, so they weren't kept.

## How to finish it

1. Done on 2026-12-28: the 20 answers, committed before the first run.
2. Put the key in `.env`, then in `venture/toolkit/tiny-worker/` run `npm install` and `npm run measure`. It makes the one real run of step 2, both evals and the report, on Windows as well.
   **Or for nothing, since 2027-01-01:** a free Google key as `GEMINI_API_KEY`, and `npm run measure:free`. It compares `gemini-3.5-flash-lite` with the cheaper `gemini-3.1-flash-lite`. The first one is also the judge of the reasons, so it grades itself there. The category, which decides, is checked by code.
3. Read every failure, and choose a model.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6 | The harness works; nothing has been measured yet |
| Safety and spend | 9.5 | Made-up data, a five-cent cap on each case, the key only in `.env` |
| Clarity | 9 | Short files, and each says why it exists |

## Open, and only the founder can do it

- [x] The 20 right answers, by the founder
- [ ] The expert's look at the same 20
- [ ] The real run on both models
- [ ] Which model I would choose for this job, and why:
- [x] The quality bar needed before charging, in the decision log: at least 18 of 20, and both costly cases right. Set on 2026-12-28, before any score
- [ ] A second AI's review (for example Codex), without showing it the grades above
- [ ] Defence 1: record up to five minutes, with your voice, and link it at the top

## Practice questions

- Score: 10 / 10 on 2026-12-28. I answered on my own, without AI. The answers are in `step-52-know-the-exam/exam/my-answers.md`, and the scorer there checked them.
- Domains of misses: none.

## What I would do differently

Check exact fields with code, use a model judge for quality and ambiguous cases, and fix the golden set together with the expert.

## Reflection

- What I learned: a golden set needs fixed answers, held-out cases catch overfitting, and code checks come first and a judge after.
- What was hard and how I got past it: making the judge trustworthy, and working out the cost per job.
- What I will learn next on my own: judging with a rubric, cross-checking against a human sample, and watching for drift in production.
