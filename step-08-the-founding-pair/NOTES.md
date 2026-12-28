# Step 08: The Founding Pair — Notes

**Done when:** a qualified accountant has agreed to be our expert, twenty rules in their words are approved and admitted by `ksor build`, and they have signed the review contract.

**Status on 2026-12-28:** the pair's hours, pay and last word are settled, and the founder passed on the accountant's first comments on the rules and the contract. Then came the accountant's written yes to all twenty, with a source for each. Not finished and not tagged: the founder has to record the approval, and the contract isn't signed.

## What was done, and by whom

The AI co-founder prepared, at the founder's request:

- `venture/docs/expert-session/draft-rules.md`: twenty draft rules to check, each with a made-up example and a blank space for the expert, and five opening questions.
- `venture/docs/founders.md`: a draft. The founder hasn't confirmed it, and the expert hasn't seen it.
- `venture/docs/review-contract.md`: a draft, not in force.
- `venture/ksor/`: the knowledge record, set so that only `human:expert` can approve. **It holds no rules on purpose:** the step says an AI's own rules don't go there.

## Checks

Tried in a temporary copy with test documents (ksor 0.0.71, on Node 24):

- a draft: admitted to nobody (`"admitted": []`)
- an approval by `human:founder`: refused, `ksor-approver-unauthorised`, and nothing written
- the same document approved by `human:expert`: the build passes

In the real record `ksor build` stops with `ksor-record-empty`, which is right until the first rule arrives.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 5 | Zero of twenty rules approved; the drafts are only a starting point |
| Privacy | 9.5 | Roles only, and made-up examples |
| Clarity | 9 | The sheet fits a one-hour session |

## Open, and only the founder can do it

- [x] Get the accountant's yes, and the hours they can give: 2 to 3 a week, as the founder reports
- [x] The sheet, with the accountant's verdict and source for each rule. The examples are still our made-up ones, and most of the wording is the draft's, which the accountant marked right
- [x] One KSoR document per rule, written by the AI from that answer, as drafts
- [x] The expert approves each rule. How they told me: in writing on 2026-12-28, "I approve these 20 rules" (translated), under a verdict for each. The founder pasted it in the chat and keeps the original outside Git; the AI hasn't seen the original
- [ ] The founder records that approval with `ksor approve`. The AI doesn't: it only rehearsed it on a copy, where all twenty were admitted
- [ ] The expert signs the review contract
- [ ] Ask the expert which law or standard is behind rules 10, 11, 12, 15, 17, 19 and 20. The answer says "law" or "standard" without naming one
- [ ] Rule 6 is wider than the product, which still sends every payment for several documents to a person. That is the careful side, so it can wait
- [x] Read `founders.md` and change what is wrong: hours, pay and the last word added on 2026-12-28

## Practice questions

- Score: 10 / 10 on 2026-12-28. I answered on my own, without AI. The answers are in `step-52-know-the-exam/exam/my-answers.md`, and the scorer there checked them.
- Domains of misses: none.

## What I would do differently

The expert owns the rules and the builder owns the stack. The worker never works from a draft, and the accountant signs.

## Reflection

- What I learned: the expert's rules reach the worker only from the approved record, never from a draft, and the review contract makes the checks and the sign-off clear.
- What was hard and how I got past it: capturing the expert's judgment, and keeping the wall between draft and approved.
- What I will learn next on my own: getting the twenty rules approved and the review contract signed, and running a pilot close.
