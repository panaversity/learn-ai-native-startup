# Step 25: Measure Before Launch — Notes

**Done when:** the targets and what a false positive looks like are written and committed before any user, every job leaves rows under one ID that only its own shop can read, and one command prints the week's numbers as `metrics.md` defines them.

**Status on 2026-12-31:** done, with the founder's own targets and predictions. The report runs on a local database with made-up data. **Not yet:** a run on Neon's dev branch, which exists and is empty. There are no users, so there is no real number anywhere in this step.

## What was done

- **`venture/docs/metrics.md`:** targets, false positives, and what would change our course. It has its own commit, made before the code, so its date can be checked.
- **The table `usage`:** each model call, each ended close, each decision by a person, and each AI-app call that did something. How it works: `venture/product/docs/usage.md`.
- **One ID per job,** from the message or the app's call, through the close, to the accountant's decision and the logs.
- **The minutes a month took,** asked when the accountant decides on our page or on the review screen. They may leave it empty.
- **`npm run report`:** active shops, activation, retention by the week a shop opened, jobs, cost, and the share accepted without a correction.
- **`venture/docs/sean-ellis-survey.md`:** three questions, whom to ask and when, and how to read few answers.

The AI drafted all of this, under the founder's general go-ahead. On 2026-12-31 the founder went through the targets and made two harder.

## The made-up baseline

Fifty made-up jobs in five made-up shops: `venture/product/docs/weekly-report-made-up.md`. It was counted by hand first, and the report agreed. In its busy week 4 of 5 decisions were accepted, and nobody had looked at 6 more jobs.

**This isn't the baseline of the verified autonomy rate.** That one starts with the first real shop, in step 26, in a file of its own.

## Tests

304 tests: 302 pass, and 2 are step 16's expected failures. The 29 new ones are in `test/usage/`. They cover a crash in the middle, a message delivered twice, two messages at once, the database being away, and another shop trying to read the rows.

**Not in the right order this time:** the tests for the rows were written before the code, but not run or committed before it. So there is no recorded failing run. The report was written together with its tests.

**Broken on purpose:** twelve protections, one at a time. All twelve were noticed. One of my breaks changed nothing at first, so I replaced it with a real one.

**A real run:** a month was closed through the connector on a local server. Seven calls, a decision and the end of the process carried one ID, in the table and in the logs. It showed two faults that no test had: a question to the accountant was logged under its own ID, and the decision's line said "agent" for a person. Both are fixed, and a second run showed it.

## Known gaps

- **No real model has been called,** so no cost was compared with a bill. Costs come from the price list.
- **A call whose answer never arrives** may be billed, and has no row.
- **The dev branch of Neon is empty.** The report ran on a local Postgres 16.
- **Lessons 24.6, 29.6, 35.6 and 36.8 weren't read:** the site can't be opened from the AI's computer.
- **"Accepted" is only as good as the accountant's look.** So read the minutes next to it.

## My predictions, before the first shop

*Given by the founder on 2026-12-31, before any shop, and translated by the AI. They don't change afterwards.*

| Of the first five shops | I predict |
| --- | --- |
| How many close a first month in 21 days | 3 |
| How many close a second one | 2 |
| How many pay | 2. The target is 3, so I expect to miss it |
| Of ten decisions, how many the accountant accepts without a correction | 8 |
| Minutes the accountant needs for a month | 35 |
| What I'm most likely wrong about | Whether shopkeepers will really pay PKR 5,000 of their own money. I don't expect more than 2, because they already pay an accountant for tax |

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | 29 tests, twelve deliberate breaks, one real run, a report checked by hand |
| Completeness | 6 | No dev branch, no real model, four lessons unread |
| Founder's judgment | 8 | The founder chose the number that counts most, made two targets harder, predicted to miss one, and decided what happens then |

## Open, and only the founder can do it

- [x] Which number counts most, and its target: paid the full price, 3 of 5 shops
- [x] The activation target: it stays 3 of 5. So if only three shops start, all three must pay
- [x] Argue the other targets: Day 7, Day 30, Day 60, referral, minutes and cost.  Change what you don't believe in `metrics.md`, with a dated line
- [x] Write the predictions above
- [x] Put the survey's main question in your own words
- [ ] Go through lessons 24.6, 29.6, 35.6 and 36.8
- [ ] Run the report on Neon's dev branch, after the migrations
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What you would do differently: write the targets first and not make them easier later. And follow each group of shops from its first close to the second, the third and the payment, and not be glad about sign-ups

## Reflection

*The founder's words, sent in Roman Urdu on 2026-12-31 and translated by the AI.*

- What I learned: targets must be written before there are users, or else you see the numbers and want to change the goal. And a target and a prediction are different things: my target is 3 and my prediction is 2, and I shouldn't hide that gap.
- What was hard and how I got past it: the target for review time was 60 minutes, and the price counted on 45. I made the target 45, so the margin holds too. And deciding what we do if only 2 shops pay: stop, and ask why.
- What I will learn next on my own: to measure the verified autonomy rate and the accountant's real minutes in the pilot, and to report the Sean Ellis survey together with how many people answered.
