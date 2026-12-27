# Step 04: Agent Skills — Notes

**Done when:** two skills load for their own inputs and stay quiet for look-alikes, and a qualified expert has approved every rule in the expert skill.

**Status on 2026-12-27:** both skills are written and tested, and the founder reports an accountant's review and approval of the rules. Open: a better source for rules 3 and 4, and a real miss, which we haven't seen.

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
| Correctness | 7.5 | 9 of 9 on the new wording. The AI can't confirm the review itself, and rules 3 and 4 need a better source |
| Safety and privacy | 9.5 | Made-up data; the debrief skill stopped on personal details |
| Clarity | 9 | 34 and 54 lines, one job each |

## Open, and only the founder can do it

- [x] Find a bookkeeper or accountant and go through the eight rules for an hour. Start with these questions:
  1. For a sole owner, a partnership and a company, where do you record owner money in and out?
  2. What evidence do you accept for a mixed-use split, and how often is it refreshed?
  3. Which of the eight rules is wrong, or unsafe for your clients?
  4. Is three days around the expected payment date useful for matching?
  5. Would you accept a match on amount and date alone?
- **The expert's review, as the founder reports it.** An accountant and bookkeeper (bookkeeping and tax, four years' experience) went through the rules with me by WhatsApp and phone on 2026-12-27, for about 30 to 45 minutes. No name is recorded. From the answers the AI reworded rules 2 to 5 and added rule 9 (a record of every decision). 9 of 9 fresh-session tests pass
- **The approval, as the founder reports it.** The same day the accountant approved the new wording, on condition that supporting evidence and an audit trail are kept. The AI developer wasn't in the talk and hasn't seen the original messages: it was given the reply as a text I passed on
- An AI tool's earlier comments on the eight rules are in `venture/docs/expert-session/ai-suggestions.md`, as questions for that hour. They aren't an approval, and no rule was changed
- [x] Change the rules after the expert's answers. The DRAFT notice stays until rules 3 and 4 have a better source
- [x] Check the linked sources: a check passed on by the founder on 2026-12-27 found that rules 1, 2 and 5 hold, 3 holds in part, and 4's source didn't fit and was taken out. Rules 4, 6, 7, 8 and 9 rest on general practice, for the expert to confirm
- [ ] Record a real miss in `TESTS.md` when one happens

## Practice questions

- Score: 10 / 10 on 2026-12-27. An AI tool had checked my first set of answers. I then answered again on my own, with the same letters. They are in `step-52-know-the-exam/exam/my-answers.md`.
- Domains of misses: none.

## What I would do differently

I would spend more time testing different real-world scenarios and checking the results before using a skill in a project.

## Reflection

- What I learned: I learned how AI skills help agents follow specific instructions and use expert knowledge to complete tasks more effectively. I also understood why clear instructions and proper organization matter.
- What was hard and how I got past it: Understanding the difference between skills, hooks, and MCP tools was a bit difficult. I focused on their purpose and how each one is used in a real workflow.
- What I will learn next on my own: I want to learn how to create and test my own AI skills and improve them through practical examples.
