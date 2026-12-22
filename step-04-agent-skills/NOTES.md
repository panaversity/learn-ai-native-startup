# Step 04: Agent Skills — Notes

**Done when:** two skills load for their own inputs and stay quiet for look-alikes, and a qualified expert has approved every rule in the expert skill.

**Status on 2026-12-22:** both skills are written and tested. Not finished and not tagged: no real expert has approved the rules.

## What was done, and by whom

- The founder asked the AI to do as much as it could, and to use an AI worker as the domain expert.
- `interview-debrief` (founder skill): sorts one talk into challenged, confirmed, surprised and weak evidence. It refuses notes that hold personal details.
- `business-or-personal` (expert skill): eight rules, five worked examples and a source for each rule. **An AI playing a bookkeeping expert drafted them.** That isn't an hour with an expert, and it can't approve a rule. The skill carries a DRAFT notice, and repeats it in every answer.
- Both are copied to `.claude/skills/` and `.agents/skills/`.

## Tests

16 inputs in fresh sessions, run on the first and the second description: 16 of 16 correct both times. Details are in each `TESTS.md`. We looked for a miss with harder inputs and didn't find one, so that checklist item is open rather than made up.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6 | The skills behave, but no accountant approved a rule, and the linked sources were read only in search summaries |
| Safety and privacy | 9.5 | Made-up data; the debrief skill stopped on personal details |
| Clarity | 9 | 34 and 54 lines, one job each |

## Open, and only the founder can do it

- [ ] Find a bookkeeper or accountant and go through the eight rules for an hour. Start with these questions:
  1. For a sole owner, a partnership and a company, where do you record owner money in and out?
  2. What evidence do you accept for a mixed-use split, and how often is it refreshed?
  3. Which of the eight rules is wrong, or unsafe for your clients?
  4. Is three days around the expected payment date useful for matching?
  5. Would you accept a match on amount and date alone?
- [ ] Change the rules to the expert's words, then remove the DRAFT notice
- [ ] Open the four linked sources and check that each says what the rule claims
- [ ] Record a real miss in `TESTS.md` when one happens
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
