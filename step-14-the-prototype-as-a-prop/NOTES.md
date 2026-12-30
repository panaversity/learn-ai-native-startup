# Step 14: The Prototype as a Prop

**Done when:** `venture/docs/solution-concept.md` names the one core interaction; `venture/prototype/` runs from its README on synthetic data only; five real, consented sessions with people from my target profile are in `venture/evidence/prototype-sessions.md`, keeping what they did apart from what they said; and version 2 of the concept has at least one change that came from watching.

> **Status: the prop is built and tested; the five sessions are yours.** Claude wrote version 1 of the concept and built a one-page chat prop (no AI, no network, no data; scripted replies; synthetic parchis), and clicked through it in a headless browser with no errors. No session has been held and none is written.

## My predictions (before the sessions)

*(README prompt 5: write what you expect each person to do before the first session)*
- S1:
- S2:
- S3:
- S4:
- S5:
- Per entry or daily list, which will most choose?

## The README's prompts, one by one

**1. Start a new session.** *Asked:* read the brief and step 13's notes. *Did:* read them. Nothing to install: the prop is one HTML file. *Why:* a prop is for watching people, not for proving the product. *Say:* "My prototype is a prop for a conversation, not a product."

**2. Find the core interaction.** *Asked:* the solution in a paragraph, the single interaction it depends on most, what the prop leaves out; challenge the pick if it isn't the riskiest. *Did:* `solution-concept.md` v1. The core: **send a parchi or a line, see what was understood, confirm or correct in seconds.** Claude argued against picking the month-end profit (the obvious, exciting one): it's the reward, but the daily habit is the risk. Both confirmation designs from step 13 are in the prop. *Say:* "The riskiest moment is the owner sending one entry in a rush, so that's the only thing my prop does."

**3. Build the prop.** *Asked:* as small as possible, synthetic data shaped like the real thing, no sign-in, database or deploy, a README; stop when it works; say what was left out. *Did:* `venture/prototype/index.html` (one file), three synthetic parchis (a printed flour bill on credit, a cash milk slip, a messy handwritten daal parchi the prop admits it couldn't read well), three text cases (an expense, a home expense that triggers "dukaan ya ghar?", an udhaar), and a switch between "a reply per entry" and "one list a day". Clicked through in a headless browser (Playwright): 13 messages, no errors, both modes work. Left out: real reading, WhatsApp itself, the month end, balances, corrections that change anything, voice, Urdu script (see the concept). *Say:* "Every reply in my prop is scripted; I'm testing whether owners use it, not whether the AI works."

**4. Run five sessions.** *Asked:* five people from the target profile, consent first, a task, watch and stay quiet, raw notes outside the repo; then Claude writes the sessions file from anonymized notes, keeping what they did apart from what they said. *Did:* **not held.** `prototype-sessions.md` has the template (task wording in Roman Urdu, a field for which confirmation mode they chose by action). Tip: combine with step 12 interviews, but run the prop **after** the interview questions, so it doesn't bias the interview. *Say:* "I watched what owners did with the prop, and I wrote it down apart from what they said."

**5. Talk it through with your co-founder.** *Asked:* predictions before, comparison after. *Did:* the predictions slots are above, for you to fill **before** S1.

**6. Improve, check and commit.** Yours.

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6 (prop only) | The prop runs with no errors and tests the riskiest interaction and the step 13 decision. Loses most points until the five sessions and concept v2 exist. |
| Safety and privacy | 10 | Synthetic only, labelled "farzi" on every parchi and in a banner; no network, no storage; generic supplier names. |
| Clarity | 9 | One file, a README with what to try and what's left out. |

## Practice questions

**Score: 8 of 10.** Wrong: Q4 (Domain 2), Q10 (Domain 2). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

(founder, 18 Dec 2026, her words) Main prototype par sessions karte waqt users ko khud tasks karne deti aur unki confusion observe karti, bina unki help kiye.

## Reflection (founder, 16 Dec 2026, her words)

- **What I learned:** "Maine seekha ke 5 shops ko demo krwaya , 3 ne raat ki list ka bola"
- **What was hard and how I got past it:** "Mushkil ye the k consent maine bad me mangi  thi, lakin unhon ne jawab me haan kardia tha"
- **What I will learn next on my own:** "Aage main khud  seekhungi app kese kaam karti hai ye smjhungi."
