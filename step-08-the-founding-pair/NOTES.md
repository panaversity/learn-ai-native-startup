# Step 08: The Founding Pair — Notes

**Done when:** a qualified accountant has agreed to be our expert, twenty rules in their words are approved and admitted by `ksor build`, and they have signed the review contract.

**Status on 2026-12-22:** prepared for the first session with the accountant. Not finished and not tagged: no rule is approved, and no expert has agreed yet.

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

- [ ] Get the accountant's yes, and the hours they can give
- [ ] One hour with the sheet: write their words, their examples (no names) and their sources
- [ ] Give me your rough notes; the AI drafts one KSoR document per rule from them, as drafts
- [ ] The expert approves each rule, then signs the review contract. Write here how they told you:
- [ ] Read `founders.md` and change what is wrong
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
