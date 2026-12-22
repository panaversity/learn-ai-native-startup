# Step 11: Plan Customer Discovery

**Done when:** `venture/docs/discovery/` has the target profile, my interview guide (written by hand first, then audited, with what I changed), outreach drafts with a follow-up cadence and the consent script; `venture/evidence/discovery-tracker.csv` exists with no personal details; and my list of real names is kept outside the repo.

> **Status: drafted by Claude at the founder's request.** Two parts are yours by design: the hand-written guide (part 1 of `interview-guide.md`) and the real-names list, which never enters the repo. Claude also built `venture/toolkit/evidence-check/` (9 tests pass) so every interview file can be checked for personal details and the stop line counted honestly.

## The README's prompts, one by one

**1. Start a new session.** *Asked:* read the brief and step 10's notes. *Did:* read them. Privacy reminder from here on: real people's names, numbers and shop names never go in any file. *Why:* interviews are the Idea stage's most valuable evidence. *Say:* "From step 11, every file is checked for personal details before it's committed."

**2. Write the target profile.** *Asked:* titles, company types and sizes, seniority, where they gather, priority order, a section per persona, no real names. *Did:* `target-profile.md`: persona 1, the one-shop owner, split into 1a (keeps it themselves), 1b (pays a munshi), 1c (a son does it); persona 2, the munshi; persona 3, the family helper. Priority order for the first ten includes **two grocers nobody on the team knows**, because friends are polite. *Why:* the stop line is about independent owners; mixing segments shows who feels the pain most. *Say:* "At least two of my first five are strangers, so politeness can't decide the result."

**3. Audit your guide.** *Asked:* write about ten questions by hand first, then Claude audits each for leading, future, too broad, socially desirable, adds two deflection probes, checks every assumption is covered and nothing pitches. *Did:* Claude can't write your hand version, so `interview-guide.md` has (1) a blank for yours, (2) an audit of six typical first-draft questions with rewrites, and (3) an eleven-question guide in Roman Urdu and English, mapped to A1, A2, A3, with two deflection probes and a coverage check. The pitch comes only after the last question, and anything said after it is marked "after the pitch". *Why:* "Would you use it?" gets a polite yes; "tell me about the last time" gets a story. *Say:* "Every question in my guide asks about the last time, never 'would you'."

**4. Outreach, consent and the tracker.** *Asked:* a short message per channel, a follow-up cadence (at most twice), `consent.md`, an empty tracker, and a reminder that real names stay outside. *Did:* four channels (partner's introduction, a grocer you know, walk-in, a munshi), all in Roman Urdu with English; cadence day 0, day 3, day 8, then stop; avoid Ramzan, Eid, weddings, evenings. `consent.md` in Roman Urdu and English, with five privacy rules. `discovery-tracker.csv` with the seven columns and no rows. **Reminder: your list of real names and numbers stays on your phone or a private sheet, never in this repo.** *Why:* consent and privacy are what make the evidence usable and the founder trustworthy. *Say:* "Each person heard the consent script, and nothing in the repo can identify them."

**5. Talk it through with your co-founder.** *Asked:* rehearse: Claude plays a busy, polite, uninterested grocer; afterwards it flags questions that asked for opinions or the future. *Did:* not run (it needs you asking the questions). In Claude Code, paste prompt 5 and ask your questions in Roman Urdu. Expect vague answers like "sab theek chal raha hai": that's where the two probes help. *Say:* "I rehearsed with a grocer who didn't care, and I learned to ask for the last time."

**6. Improve, check and commit.** Yours.

## Main decision of this step

Whom to reach first, and whether at least two of the first five are strangers. Logged as PENDING in the decision log. **Decided 11 December 2026: (b), at least two strangers in the first five.** I first said (a), then switched after Claude's warning about polite friends: "b karlo".

## Rehearsal with simulated shopkeepers (11 December 2026). NOT EVIDENCE

I rehearsed my interview questions on two AI-simulated shopkeepers: persona 1, "a friend of the partner", and persona 2, "a stranger". One of them says outright "main simulated dukaandaar hoon". **These are practice, not interviews:** they are not in the discovery tracker, they don't count for step 12 or the Idea gate, and nothing in `problem.md` changes because of them.

What the rehearsal taught me about my guide, to try with real owners:
- "Last night" questions get concrete answers (30-40 minutes), while profit questions get ranges or a refusal ("sahi sahi number nahi bataunga"). Ask how they know, then let it go.
- Owners may refuse to show the register. Ask only for the top page of the udhaar copy, without names.
- Data trust ("mere data ka kya karte hain") and "pehle kaam karke dikhao" came up. Have an answer ready, and don't pitch.

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7.5 | All four files and the tracker exist; every assumption is covered by the guide; the evidence checker passes 9 tests. Loses points: no hand-written guide yet, no rehearsal yet. |
| Safety and privacy | 10 | Roles only; consent script with five privacy rules; the tracker has no name columns; a checker flags phone numbers, CNICs and emails. |
| Clarity | 9 | Roman Urdu and English side by side; each question tied to an assumption. |

## Practice questions

**Score: 7 of 10.** Wrong: Q4 (Domain 5), Q8 (Domain 2), Q9 (Domain 2). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

pehle khud sawal likhti, phir misaal dekhti

## Reflection

- **What I learned:** pichli baat ke baare mein poochna, future ke baare mein nahi
- **What was hard and how I got past it:** maine seekha k dukandaro ki problem ko smajhte hue unse agla sawal karna
- **What I will learn next on my own:** "interview ke sawal jese pichli baat poochna taake record ka pata chale aage ki baat nhi pochni" *(her words, 15 Dec 2026)*

*(The first two lines are Claude's examples, which the founder adopted; the third is her own, 11 December 2026.)*
