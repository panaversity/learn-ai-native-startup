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
- **Answers passed on by the founder on 2026-12-27.** The founder says a real accountant gave them. Not yet written down: the person's kind of work and experience, the date and how they talked. From these answers the AI reworded rules 2 to 5 and added rule 9 (a record of every decision). 9 of 9 fresh-session tests pass. The new wording has not been shown back for approval, so the DRAFT notice stays. **Final approval: not recorded yet**
- An AI tool's earlier comments on the eight rules are in `venture/docs/expert-session/ai-suggestions.md`, as questions for that hour. They aren't an approval, and no rule was changed
- [ ] Change the rules to the expert's words, then remove the DRAFT notice
- [x] Check the linked sources: a check passed on by the founder on 2026-12-27 found that rules 1, 2 and 5 hold, 3 holds in part, and 4's source didn't fit and was taken out. Rules 4, 6, 7, 8 and 9 rest on general practice, for the expert to confirm
- [ ] Record a real miss in `TESTS.md` when one happens
- [ ] The ten practice questions, tried again without AI (see below)

## Practice questions

- Score: 10 / 10 on 2026-12-27, **with an AI's help**, so it doesn't show what I know on my own. An AI tool had checked the answers first sent, and the letters sent afterwards were the same. They aren't in `step-52-know-the-exam/exam/my-answers.md`, so they count in no readiness figure.
- Domains of misses: not known until I answer them on my own.

## What I would do differently

I would spend more time testing different real-world scenarios and checking the results before using a skill in a project.

## Reflection

- What I learned: I learned how AI skills help agents follow specific instructions and use expert knowledge to complete tasks more effectively. I also understood why clear instructions and proper organization matter.
- What was hard and how I got past it: Understanding the difference between skills, hooks, and MCP tools was a bit difficult. I focused on their purpose and how each one is used in a real workflow.
- What I will learn next on my own: I want to learn how to create and test my own AI skills and improve them through practical examples.
