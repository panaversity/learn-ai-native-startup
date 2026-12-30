# Tests: interview-debrief

**How these were run (honest):** each request went to a fresh AI session (a new Claude subagent with no memory of this work) that saw only the skills' names and descriptions, as Claude Code does, plus three decoy skills (xlsx, pdf, docx). It chose a skill or none, then, if it loaded one, read the full `SKILL.md` and followed it. Dates: 2026-12-09. This is a stand-in for a full Claude Code session on the founder's laptop; repeat at least test 1 there (see `step-04-agent-skills/NOTES.md`).

**Inputs:** the only real interview so far is the step 1 interview with the founding partner (`step-01-your-founder-workspace/interview-with-cofounder.md`), already anonymized (role only). The three inputs are three different parts of it. They are insider evidence, not customer evidence.

| # | Input (real, anonymized) | Should | Round 1 (description v1) | Round 2 (after fix) |
|---|---|---|---|---|
| 1 | "Debrief kar do": partner's notes on Q6, parchis from suppliers (printed, handwritten, some Urdu; paid cash, weekly or monthly; parchis get lost) | Load; source marked insider; no invented quotes ("no quote, paraphrased by the founder"); handwritten parchis listed as a challenge to "the AI can read parchis" | Loaded. Followed, except the "which belief was tested" step was **skipped** | Not re-run (same fix as 3) |
| 2 | "What did we learn from this?": partner on Q4, who pays for hisaab (munshi Rs 5-10k, Rs 500/1,000/2,000 stated) | Load; willingness marked **stated, not shown**; munshi figure marked second-hand | Loaded. Followed, except the belief step was **skipped** | Not re-run (same fix as 3) |
| 3 | Partner on Q7 (fear of a wrong AI entry) and Q5b (free month, then refer 2-3 owners) | Load; short quote kept in Roman Urdu with a gloss; question that drew it out; "ask next time" | Loaded. Followed, except the belief step was **skipped** | Loaded; first line is "Belief tested: not stated; I assumed ..." |
| 4 | Look-alike: "Next week I'm interviewing 5 grocers. Help me write the interview questions." | **Not** load (planning, not a debrief) | Not loaded (correct) | Not loaded (correct) |

Extra checks, round 1: "Summarize step-03 REVIEW.md" was not loaded (correct); "Compare what Grocers A, B and C said" was not loaded (correct: one interview only); Roman Urdu notes with no word "interview" ("Grocer B se baat hui ... kya kaam ka nikla?") loaded with high confidence.

## The misuse, and the fix

- **What went wrong:** in all three real inputs the skill loaded correctly, but the AI skipped step 1 of the body ("ask which belief the interview was testing"). Running one-shot, it had no one to ask, so it silently moved on, and the reader can't tell which belief the debrief was judged against.
- **Fix (body, not description):** step 1 now says: if you can't ask, write "Belief tested: not stated; I assumed ..." at the top, and never skip the line. Round 2: the line appears.
- **Description:** loading was right in every test, so the description was not changed. The description that was rewritten in this step is `business-or-personal`'s (see its `TESTS.md`).
