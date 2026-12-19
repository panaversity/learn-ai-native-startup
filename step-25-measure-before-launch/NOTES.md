# Step 25: Measure before launch (notes)

**Done when:** "maine pilot se pehle naap tay kiya: 5 mein se 3 dukaanein 3+ entries, 90% pehli baar haan, 1 likha hua paise ka wada, 1 khud se referral; aur apna andaza (3 aur 1) pehle likh diya."
*(founder, 13 Dec 2026; the co-founder's suggested line, which she accepted: "22 theek, 23 theek, 24 theek")*

> Prepared 13 December 2026 by the co-founder. No real shop yet; every number below is made up.

## What is built

- **`usage_events`** (`venture/product/migrations/009_usage.sql`): one row per job (an owner's message, or a close), under forced row-level security, applied to Neon dev.
  - Each row carries the job id, a correlation id, the kind (entry, answer, question, close), the model, tokens in and out, the cost at list price, the owner's review minutes and the outcome (accepted, corrected, discarded).
  - A retried job is never counted twice.
- **Written by the worker:** each WhatsApp message's conversation writes its row, with that job's share of tokens. The founder's later "haan" or "nahi" sets the entry's outcome.
  - The correlation id is in the row and in the job's log line.
  - **Not yet:** a row for the month-end close Workflow, and carrying the correlation id into the MCP log. The MCP log has its own correlation id.
- **Honest difference from the step's wording:** the step asks for one row per **model call**. This writes one row per **job**, with the job's total tokens, because Pi reports usage as running totals. If the founder wants per-call rows, that is a change to make with her.
- **The weekly report** (`src/usage/report.ts`, `npm run report`): active shops per week, activation, retention by weekly cohort, jobs, cost per job, and the share accepted without correction.
- **Tests:** `test/usage/usage.test.ts` has 4 tests:
  - one row per job, and a retry is not counted twice;
  - a company reads only its own rows;
  - the outcome is set only in the company's own rows;
  - the report's numbers on a small made-up case.
- All tests: 158 pass, with 18 live Neon tests skipped here.
- **Made-up baseline** (`npm run report`, PGlite, 5 made-up shops, 50 made-up jobs, 13 Dec 2026). **This is not evidence about real shops:**
  - week of 2026-12-14: 5 active shops, 25 jobs;
  - week of 2026-12-21: 3 active shops, 25 jobs;
  - activation (5 accepted entries in 7 days): 1/5;
  - cohort 2026-12-14: 100% in week 1, then 60%;
  - cost per job: $0.000317 at list price ($0 paid on the free plan; per-entry figures from step 18's run 3);
  - accepted without correction: 92%.
- **Drafts:** `venture/docs/metrics.md` (definitions, false positives, and ❓ where her targets go) and `venture/docs/sean-ellis-survey.md`.

## Predictions, before any live data (13 Dec 2026)

- The founder predicts that **3** shops will send entries themselves on 14 and 15 Dec, and that **1** will say it will pay.
- Honest note: these are the same numbers the co-founder used as the answer-format example ("maslan '3 aur 1'"). They are recorded as her prediction, but they may echo the example.
- Targets: see `venture/docs/metrics.md`, which was committed on its own before any live entry.

## Pending (needs the founder)

- Check the survey wording.

## Reflection

*(founder, 13 Dec 2026, word for word; her lines follow the ideas the co-founder offered)*

- What I learned: "ye seekha k targets aur apna andaza pilot se pehle kyun likha, aur November ka record kyun nahi ginta."
- What was hard and how I got past it: "masla ye aya k pilot se pehle apna andaza likhna, ya aise targets chunna jo bahut aasaan na hon."
- What I will learn next on my own: "aaege ye  seekhungi k pilot ke nateeje imaandaari se kaise padheinge"

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 6), Q2 (Domain 6), Q3 (Domain 6). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
