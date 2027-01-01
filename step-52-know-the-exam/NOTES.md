# Step 52: know the exam

**Done when:** I know from measured scores where I stand in all eight domains, and have chosen what to revise first.

**Status:** the AI's part is done: the scorer and the search for evidence. **Everything that measures me is empty,** because only I can fill it.

## What was done

- `exam/scorer/`: reads the keys of all 542 practice questions (510 until the academy's update of December 2026, and answers from before it are scored against the old ones), scores my answers, draws a timed diagnostic and grades it.
- `exam/blueprint.md`: 34 objectives. A file for 31 of them, none for three.
- `exam/my-answers.md`: only the format. `exam/readiness.md`: 51 steps missing, which is true.

**The AI doesn't write** `exam-facts.md`, `patterns.md`, `diagnostic-1.md` or `baseline.md`. The step asks for them in my words, without AI. **It answered no question, and opened no file of step 54's mocks.** The scorer never reads that folder.

## How to use it

In `exam/scorer/`, with Node 24: `npm install` once, then

| Command | What it does |
| --- | --- |
| `npm run score` | my answers into `readiness.md` |
| `npm run draw -- 42` | 35 questions into `diagnostic-42-questions.md`. Any number will do |
| `npm run grade -- 42` | scores `diagnostic-42-answers.md` by domain, and names the objectives missed. It never shows the right answer |

## Checks

- 27 tests. They were written with the code, not before it.
- All 510 keys were read a second time in another way, and none differed. *One step still has to be checked by hand, by me.*
- The answers are written in several slightly different forms. A first pattern read only part of them. The scorer now stops with the step and question if it can't read one, and never leaves one out.

## What surprised us

- Half the exam is domain 4, which is the part an AI built for me. It is where I have most files and may understand least.
- The gaps in the evidence are all about people.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Scorer: correct | 9 | Two independent readings agree |
| Scorer: clear | 8 | One file of rules, one of places, one of commands |
| Blueprint | 8 | Every path exists. A script looked |
| My readiness | – | Not measured |

**Hours it took me:** *[founder]*

## Open, and only the founder can do it

- [ ] `exam/exam-facts.md`, without AI, after reading the guide. Then the AI lists what is wrong
- [ ] Open the files in the blueprint, and rate all 34
- [ ] The ten questions of each step, 1 to 51, without AI, into `my-answers.md`. *They are asked for in each step anyway*
- [ ] Check one step's keys by hand, and three rows of `readiness.md`
- [ ] The guide's six sample questions, then `exam/patterns.md`, without AI
- [ ] On another day: the diagnostic, 35 questions in 60 minutes, then `exam/diagnostic-1.md`
- [ ] `exam/baseline.md`, and the choice of what to revise first, in the decision log **before** asking the AI
- [ ] The talk with the co-founder

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
