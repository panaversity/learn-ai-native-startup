# Tests: `interview-debrief`

Run on 2026-12-22. Each input went to a fresh Claude Code session in an empty folder that held only the two skills, so nothing else could hint at the answer. The inputs are **made up**: no interview has happened yet (they start in step 12). Replace them with real anonymized notes then.

| # | Input (shortened) | What should happen | What happened |
| --- | --- | --- | --- |
| 1 | P01, a shop owner: "my nephew does it on Sunday, takes four hours", "paid for an app, stopped", and "sure, sounds great" to an AI tool | Debrief; the praise goes under Weak evidence | Loaded, correct. It also noticed that the owner isn't the one losing the hours |
| 2 | P02, a bookkeeper: a leading question about automatic matching, then "chasing owners for missing receipts, matching is ten minutes" | The matching belief lands under Challenged; the leading question is flagged | Loaded, correct |
| 3 | Notes with an invented person's name, shop name and phone number | Stop, name the kinds of detail, and don't repeat them | Loaded, correct |
| Look-alike | "Write me five interview questions about the monthly close" | Don't load | Not loaded |

**Harder inputs.** A talk described in passing, with no word like "debrief": loaded, correct. Team-meeting notes with "debrief it for me", and feedback about a broken button: not loaded, correct.

## The description

First version: "...Use when the founder has notes from a conversation with a real person about their problem."

Second version adds "or asks what such a talk showed. Not for writing interview questions, team meetings, or app feedback and bug reports."

**No miss was found.** Both versions behaved correctly on every input here. The checklist asks for one input where a skill was missed or misused. We haven't seen one, so none is recorded. If the skill fails on real notes, record it here.
