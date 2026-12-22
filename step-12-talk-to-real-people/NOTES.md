# Step 12: Talk to Real People

**Done when:** I have held at least ten real interviews (five is the floor, with the reason) with independent grocers and people from my target profile, each anonymized in `venture/evidence/interviews/INT-NN.md` with a same-day debrief; `synthesis-1.md` and `synthesis-2.md` each list evidence for and against my three riskiest assumptions with a balance check; the tracker matches the files; and `problem.md` has a new version that fits the evidence.

> **Status (12 Dec 2026): 5 interviews recorded (INT-01 to 05), founder-reported; INT-03's text was AI-formatted from her notes (weaker evidence).** The after-pitch questions were not asked yet, so the stop line is untested (the checker shows "crossed" only because "not asked" counts as no). INT-04 and INT-05 are walk-ins with strangers in the founder's area, short notes. INT-01 and 02 are not yet corroborated. INT-01 and INT-02 were held in person on 12 December 2026, with notes reconstructed from memory the same day, no recording. Synthesis: `venture/evidence/interviews/synthesis-01-02.md`. Evidence check: no personal details, tracker matches. Still needed: the partner's one-line confirmation of the visits, consent confirmed, 3 more interviews, one with a true stranger. *(Earlier status: NOT STARTED.)* Claude prepared the tools only: an interview file template, a synthesis template, and an evidence checker that flags personal details, matches the tracker to the files and counts the stop line. Every interview must be real; invented interviews fail the step, and Claude will never write one.

## Outreach (11 December 2026)

The founding partner's reply to my WhatsApp, pasted by me: "haan beta kyun nahi meri jaan pehchan ka ek dukaandar hai , or ek dusra bhi hai isi line me bs is se slaam dua hai". Two interviews arranged (G01, G02 in the tracker), no date yet, **none held**. G02 is a loose acquaintance of the partner, not a full stranger, so my choice (b) still needs at least one grocer nobody on the team knows. My clarification: "salam dua se ye matlab nahi k jante hain bs name wagera pata hai". **My judgment: I count G02 as a near-stranger for (b).** I still aim for one full stranger.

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

**Score: 8 of 10.** Wrong: Q3 (Domain 2), Q10 (Domain 2). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

(founder, 18 Dec 2026, her words) Main 10 ke 10 interviews complete karti, sab ke real notes rakhti aur pitch ke baad wale sawal bhi zaroor poochti.

## Reflection

- **What I learned:** "ye seekha k interview kese lia jata hai kia sawal hone chahye , whatsapp connsent , partner ki tasqeek ye sub kaam" *(her words, 15 Dec 2026)*
- **What was hard and how I got past it:** "mushkil ye tha k interview 03 maine bht roughly kia tha then maine wo ai se reformate krwaya , is liye usay kamzor saboot ka label laga kar rakha" *(her words, 15 Dec 2026; she corrected the ending the same night)*
- **What I will learn next on my own:** "aage ye seekhnge k app ko sell krne k lye kia karna chahye" *(her words, 15 Dec 2026)*
