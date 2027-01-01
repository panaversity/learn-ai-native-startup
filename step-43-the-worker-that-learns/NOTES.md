# Step 43: the worker that learns

**Done when:** the worker writes down what happened, proposes lessons without touching its own memory, and a lesson gets in only after held-out cases, another model and a person said yes.

**Status:** built and tested with scripted models. **Off** until the founder writes and dates the learning rules. No real model has dreamt yet.

The step's book lessons (Chapters 31 and 36) couldn't be opened from here, so they are **not read**. The step's own text and our earlier code were the source.

## What was done

- `product/docs/learning-rules.md`, committed before any of the code. **The step wants the founder to write it. The AI wrote a proposal**, with an empty line for the founder's date.
- **Experience:** one row for each finished message and close, from the records, through the new privacy flow `learn`. One in five is held out.
- **Dream:** a Workflow, Mondays, one for each shop. The database refuses it a write to memory, a gate result and an approval.
- **Checks in code,** before anything is a candidate: three jobs in which a person spoke, and nothing about power, money, links or people.
- **The gate:** Promptfoo runs each held-out case with and without the lesson. Another model judges the evidence. Our code decides.
- **Memory:** Neon with pgvector, for one shop. Each lesson leads to its candidate, and from there to its jobs.
- **A way of working** becomes a printed draft for the expert, and never memory.

## One dream and gate for each made-up shop

A rehearsal. **The dreamer and the judge were stand-ins, so it shows that the way works, and nothing about how good a model is.** Four made-up jobs for each shop, six held-out cases.

| Shop | Candidate | Gate |
| --- | --- | --- |
| a | Wrapping and packaging count as supplies | passed: better in 4 of 6, worse in none. Approved, then retired |
| a | Everything counts as stock | failed: it made nothing better. Approving it was refused |
| b | Fuel for the van counts as delivery | passed: better in 4 of 6, worse in none |

## Tests

`product/test/learning/`: 13. `test/privacy/`: one more canary, for experience and lessons. The cross-tenant suite covers the four new tables by itself.

## What surprised us

- **The first rehearsal failed every lesson.** The cases' patterns couldn't be read by JavaScript, and Promptfoo counted that as a wrong answer. `prepare` now refuses a pattern that can't be read.
- An old chat still knows a lesson that was retired, because it was told. A new chat doesn't.
- One in five held out is dear when there are few jobs: a shop with ten jobs a month needs months for a gate. The founder can write cases instead.

## Tenant isolation

- A search names the shop first and compares meanings after. Tested with the very same words and the very same numbers.
- There is no shared memory. What holds for all shops can only be a rule the expert approves.
- A dream reads one shop, under that shop's wall.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Only candidates | 9 | The database refuses the rest. Tests |
| Walls between shops | 9 | Tests, by meaning and by words |
| The gate | 7 | Works from end to end. Cases by the AI, no real judge |
| What a model would learn | 1 | Nobody has measured it |

## Open, and only the founder can do it

- [ ] **Write `learning-rules.md` yourself:** change what you disagree with, date it, and only then set `LEARNING` to `on`
- [ ] Read section 36 of the book, and compare
- [ ] With a key: a dream and a gate for the two made-up shops, then the qualifying eval of the dream's models. Choose one, with why
- [ ] Talk through three proposed lessons with your co-founder: which would you accept?
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
