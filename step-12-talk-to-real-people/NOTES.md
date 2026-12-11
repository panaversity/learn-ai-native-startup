# Step 12: Talk to Real People

**Done when:** I have held at least ten real interviews (five is the floor, with the reason) with independent grocers and people from my target profile, each anonymized in `venture/evidence/interviews/INT-NN.md` with a same-day debrief; `synthesis-1.md` and `synthesis-2.md` each list evidence for and against my three riskiest assumptions with a balance check; the tracker matches the files; and `problem.md` has a new version that fits the evidence.

> **Status: NOT STARTED. No interview has taken place, and none has been written.** Claude prepared the tools only: an interview file template, a synthesis template, and an evidence checker that flags personal details, matches the tracker to the files and counts the stop line. Every interview must be real; invented interviews fail the step, and Claude will never write one.

## Interviews held

| ID | Date | Role | Segment | Independent | Debriefed |
|---|---|---|---|---|---|
| *(none yet)* | | | | | |

## What's ready for you

- `venture/evidence/interviews/TEMPLATE.md`: copy to `INT-01.md` the same day. The fields at the top (pain in the last 3 months, WhatsApp business today, what they pay today, and the two after-the-pitch answers) are what the checker counts.
- `venture/evidence/interviews/synthesis-TEMPLATE.md`: after every five.
- `venture/toolkit/evidence-check/`: `npm run check` before every commit; it prints the stop line ("NOT DECIDED: 0 of 5 independent owners interviewed" today).
- Your `interview-debrief` skill (step 4) for each debrief.

## The README's prompts, one by one (what each will ask of you)

**1. Start a new session.** Reads the brief. *Say:* "Step 12 is where the founder talks and the AI only listens afterwards."

**2. Prepare.** Send outreach, book, reread the guide and consent before each one. While you wait you may do steps 13 and 14, but you can't pass step 15 without the interviews. *Say:* "I booked strangers as well as friends."

**3. Debrief each interview the same day.** Raw notes outside the repo; paste anonymized notes; Claude checks again for identifying details, runs `interview-debrief`, writes `INT-NN.md` and updates the tracker, quoting only what you wrote. *Why:* memory fades by evening, and hopes fill the gaps. *Say:* "Every interview was debriefed the same day from my own notes."

**4. Synthesize every five.** Evidence for and against each assumption, linked; a balance check on whether a long list reflects what people said or what you wrote down. *Say:* "My synthesis lists what went against us as carefully as what went for us."

**5. After ten, update the problem.** Which parts the interviews support or contradict; a new version of `problem.md` only if you agree.

**6. Talk it through with your co-founder.** A debrief with a co-founder who wasn't there: what surprised you, what you're tempted to ignore, where you're quoting hopes.

**7. Improve, check and commit.** Yours.

## Gilsdorf round

Not graded: nothing to grade until the interviews are in.

## Practice questions

Not taken. I chose to skip the practice questions for now.

## What I would do differently

*(founder writes one line, after the interviews)*

## Reflection

- **What I learned:** *(founder writes)*
- **What was hard and how I got past it:** *(founder writes)*
- **What I will learn next on my own:** *(founder writes)*
