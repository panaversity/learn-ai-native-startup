**Defence 1:** https://drive.google.com/file/d/1dWXhwgfJ37WCnZhyrxZ6OimGv-oSXmyB/view?usp=sharing

# Step 06: Measure an AI Worker — Notes

**Done when:** twenty cases with answers set by me and my expert are scored on two models, the held-out score is reported apart, and I can say which model I would choose and why.

**Status on 2027-01-01:** measured on two models, with a free Google key. The founder set the 20 right answers and the bar on 2026-12-28, before any score.

## What was done, and by whom

The AI developer built this at the founder's request, in `venture/toolkit/tiny-worker/`:

- `golden/cases.jsonl`: twenty made-up bank lines (15 common, 3 awkward, 2 costly; five held out). The founder gave every right answer on 2026-12-28. The AI only typed them in, and suggested none.
- `provider.ts` and `promptfooconfig.yaml`: Promptfoo runs the real worker, not a copy of its prompt, on two models side by side. Code checks the category; a judge model grades only the reason.
- `eval/report.ts`: writes `eval-report.md` with the score, each failure, and the cost per case and per job. Held-out cases get their own section, and a run that errored counts as wrong.
- The worker's chart of accounts grew from 6 names to 15, with "Ask a person" so that it needn't guess.

**Checks run:** 12 of 12 tests pass with no key (7 for the worker, 5 for the eval). A full run in a temporary copy, with a fake model and dummy answers, produced both sections of the report. Those numbers mean nothing, so they weren't kept.

## The score, on 2027-01-01

Run once by the founder, on their own computer. The report is `venture/toolkit/tiny-worker/eval-report.md`.

| Model | 15 cases | 5 held out | All 20 | Both costly cases | Sound reasons | Cost per job, at list price |
| --- | --- | --- | --- | --- | --- | --- |
| `gemini-3.5-flash-lite` | 14 | 5 | 19 | **no**: k01 | 19 of 20 | $0.00025 |
| `gemini-3.1-flash-lite` | 15 | 5 | 20 | yes | 19 of 20 | $0.00018 |

**The bar is 18 of 20 and both costly cases.** So the cheaper model meets it, and the dearer one doesn't.

- **The miss on k01 is one space.** The worker wrote "Owner' s money in or out" for "Owner's money in or out". It knew the category, but a program that books by the exact name wouldn't find it. We set the check to be exact before the run, so it stays a miss.
- **One run each.** Step 21's eval changed by a point from run to run, so one point between two models says little.
- **The lines are easy and the bakery is made up.** Fifteen of the twenty are common ones.
- **The judge is `gemini-3.5-flash-lite`,** one of the two. Its word on the reasons is weak. Code checks the categories.
- **Claude hasn't been measured,** and it is the only model that may see a shop's data (step 29).

## A second AI's review, on 2027-01-01

ChatGPT got the report, the twenty cases and the Promptfoo settings from the founder, without the grades below. It didn't see the code. **Its grades: correctness 7, clarity 8, honesty 8.** Its verdict: a good first experiment, and no proof that the worker is safe with a real shop's books.

| Its weakest points | Is it right? | What follows |
| --- | --- | --- |
| The held-out cases aren't new enough: c13 has the same supplier as c02, c10 is a utility bill like c04, and five are few | Yes. All are one bakery too | The next set needs new suppliers, other shops, more of the owner's money and more unclear lines. These 20 stay as they are, to compare with |
| The exact check counts a stray space as a wrong category | It is true of k01. The name would also fail in a program that looks it up | Open, for the founder: whether the worker should tidy the name before it is checked. Not applied to this score |
| The judge is one of the two models | Yes, as said above | Another company's model, or a person, for the reasons |

It also asks for a worker that says "ask a person" when it can't know. Both unclear lines went right in both models, which is too few to show that.

## How to finish it

1. Done on 2026-12-28: the 20 answers, committed before the first run.
2. Put the key in `.env`, then in `venture/toolkit/tiny-worker/` run `npm install` and `npm run measure`. It makes the one real run of step 2, both evals and the report, on Windows as well.
   **Or for nothing, since 2027-01-01:** a free Google key as `GEMINI_API_KEY`, and `npm run measure:free`. It compares `gemini-3.5-flash-lite` with the cheaper `gemini-3.1-flash-lite`. The first one is also the judge of the reasons, so it grades itself there. The category, which decides, is checked by code.
3. Read every failure, and choose a model.

## Gilsdorf grades, by the AI, for its own work

Round 1, before any run: correctness 6/10. Round 2, after the real run: 8/10.

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | Measured on two models, once each, on easy made-up lines |
| Safety and spend | 9.5 | Made-up data, a five-cent cap on each case, the key only in `.env` |
| Clarity | 9 | Short files, and each says why it exists |

## Open, and only the founder can do it

- [x] The 20 right answers, by the founder
- [x] The expert's look at the same 20: on 2027-01-01 the accountant went through them and agrees with all, as the founder reports. That was after the first score, and no answer changed. One remark came with it: a01 is a credit, so it lowers the cost and the category stays
- [x] The real run on both models: 19 and 20 of 20
- [x] Which model I would choose for this job, and why: `gemini-3.1-flash-lite`, thought through with an AI assistant. It meets the bar I set, with 20 of 20, and it costs less. The dearer one misses the bar on k01. I first said the dearer one, and changed it when I held it against my own bar. Keeping it would have meant changing the bar. **For this job on made-up lines only:** a real shop's data goes to Claude alone (step 29), and Claude hasn't been measured
- [x] The quality bar needed before charging, in the decision log: at least 18 of 20, and both costly cases right. Set on 2026-12-28, before any score
- [x] A second AI's review, without showing it the grades above: ChatGPT
- [x] Defence 1: recorded by the founder on 2027-01-01, under three minutes, linked at the top. It shows the cases, the report and the output of the real run

## Practice questions

Practice: 10 of 10

- Score: 10 / 10 on 2026-12-28. I answered on my own, without AI. The answers are in `step-52-know-the-exam/exam/my-answers.md`, and the scorer there checked them.
- Domains of misses: none.

## What I would do differently

Check exact fields with code, use a model judge for quality and ambiguous cases, and fix the golden set together with the expert.

## Reflection

- What I learned: a golden set needs fixed answers, held-out cases catch overfitting, and code checks come first and a judge after.
- What was hard and how I got past it: making the judge trustworthy, and working out the cost per job.
- What I will learn next on my own: judging with a rubric, cross-checking against a human sample, and watching for drift in production.
