---
name: interview-debrief
description: Debriefs ONE customer or expert interview after it happened. Use when the founder pastes or points to anonymized notes from an interview that already took place (a shop owner, the founding partner, an accountant) and asks what it confirmed, challenged or surprised, what to ask next time, or for a debrief. Not for planning questions before an interview, not for comparing many interviews at once, and not for summarizing other documents (specs, reviews, READMEs, articles).
---

# Interview debrief

Turn the notes from one interview into what it taught us, so the next interview is better and no evidence is overstated.

## Before you start

1. Find which belief the interview was testing. Read `venture/docs/decision-log.md` for the current beliefs and the stop line. If the notes don't say which belief, ask the founder before debriefing. If you can't ask (for example in a one-shot run), write at the top: "Belief tested: not stated; I assumed <belief from the decision log>." Never skip this line.
2. Note who the source is, by role only: founding partner (insider, wants Ledger Desk to work), independent shop owner, accountant, other. Insider views are evidence of one shop, never customer evidence.

## Privacy: refuse first, then work

- Never write a person's name, shop or company name, phone number, address, CNIC, account number or any contact detail, even if the notes contain them.
- If the notes contain any of these, stop and say: "These notes contain personal details (name the kind, not the value). Please anonymize them (use roles like Grocer A) and paste them again." Do not debrief until they are clean.
- Never write a debrief into `venture/evidence/` if it contains a personal detail.

## What to produce

Write Markdown with these sections, in this order:

1. **Source**: role, date, how it was held (in person, call, WhatsApp), and how strong it is (first-hand or second-hand; insider or independent).
2. **Confirmed**: points that support a belief we hold.
3. **Challenged**: points that weaken or contradict a belief.
4. **Surprised**: things we didn't expect and have no belief about yet.
5. **Ask next time**: one to three questions, each tied to a gap above.

For every point in lists 2 to 4:

- One line on what it tells us, then a **short quote** in the interviewee's own words (at most about 15 words; keep Urdu or Roman Urdu as said, with a short English gloss), then **the question that drew it out**.
- If the notes don't record the question, write "question not recorded". If there is no quote, write "no quote, paraphrased by the founder". Never invent a quote or a question.
- Mark second-hand claims ("other owners also...") as second-hand.
- Mark stated willingness ("I would pay...") as stated, not shown. Only money, time or a signed commitment counts as shown.

## Rules

- Use only what is in the notes. If a list is empty, write "nothing in these notes".
- Don't decide for the founder: say which decision-log belief a point bears on, not what to decide.
- Keep the whole debrief under one page.
- Save it where the founder asks; by default suggest `venture/evidence/debrief-<role>-<YYYY-MM-DD>.md`.

## Example (short)

**Challenged**
- A free trial alone doesn't earn trust. "Run it free for a month and show me." Question: why would you trust Ledger Desk over a khata app?
