# Step 13: Price It Before You Build

**Done when:** `venture/toolkit/cost-model/` has my `SPEC.md`, `model.ts` and passing tests; `venture/docs/first-price.md` sets a first price per month from what interviewees spend today (with interview IDs), gives Contribution I for one shop for one month, and names the line that matters most and how I'll test it; and every assumption is labelled measured, quoted or guessed.

> **Status: the model is built; the price waits for interviews.** Claude drafted the spec, wrote the tests first (seen failing: "Cannot find module './model.ts'"), then the model: **6 of 6 pass, typecheck clean.** The first price can't be set from interviewees yet (none held), so `first-price.md` uses Rs 500 as a working price.
>
> **The big finding:** at Rs 500 a month, the design as it stands **loses about Rs 1,400 per shop per month**, and the reason is **WhatsApp, not the AI model**. Meta started charging for service replies on 1 October 2026 (about $0.015 a message in Pakistan, per a news report). Two replies per entry come to about 390 messages, roughly Rs 1,600 a month. One daily summary for the owner's yes, instead of a reply per entry, brings the cost to about Rs 520. This is your decision to make, not Claude's.

## The README's prompts, one by one

**1. Start a new session.** *Asked:* read the brief and step 12's notes. *Did:* read them; step 12 has no interviews yet, so every volume is a guess. Commands: `npm install`, `npm test` (local, no cost). *Why:* find out the price is below cost before building, not after. *Say:* "I priced Ledger Desk before writing a line of the product."

**2. Break the job down.** *Asked:* list the kinds of work in one job (one month for one shop), items of each, which need a model or plain code, which a person reviews; ask rather than guess where interviews or the expert know. *Did:* six parts in `SPEC.md`: parchi photo → entry, text → entry, business-or-personal question, owner's question about the books, bank matching (plain code, step 3), month-end close. Volumes are guessed from the partner's "8-10 suppliers, milk and drinks daily". **Questions for you and the partner:** how many parchis and text entries does a real day have? How many questions would an owner ask a month? *Say:* "One month of books is six kinds of work, and only five of them need a model."

**3. Specify and test, then let Claude build.** *Asked:* the founder writes `SPEC.md` with the parts and three tests and commits it; Claude writes tests first, shows them failing, then `model.ts`; prices in one object with the date; every input labelled; step 6 tokens as measured where available. *Did:* Claude drafted `SPEC.md` (marked so: read and own it) with five tests (sum of parts; below cost is negative; one change, one effect; labels; free WhatsApp allowance), plus a sensitivity test. Tests failed first, then pass. Prices in `PRICES` (read 10 Dec 2026): Claude per token (pricing page), WhatsApp $0.015 a message (news report, *confirm on Meta's rate card*), Rs 276.32 a dollar (interbank, 7 Dec). Step 6 hasn't run, so tokens are guessed, not measured. *Say:* "Every number in the cost model says whether I measured it, someone quoted it, or I guessed."

**4. Price it and find the line that matters.** *Asked:* run one typical shop for one month; `first-price.md` with a price from what interviewees spend (IDs), Contribution I, a half-and-double sensitivity table, the line that moves it most and the interview question to test it. *Did:* cost Rs 1,882 a month against Rs 500: **Contribution I −Rs 1,382.** The biggest swings are message volume and WhatsApp price (each about Rs 2,400). The model line is only Rs 27 on Haiku. Four options are compared (daily summary, a higher price, both). Interview question added (messages a day; confirm each or one list). **No interview IDs**, because there are no interviews. *Say:* "The line that decides our margin is WhatsApp messages, not the AI, so we confirm a day's entries in one message."

**5. Talk it through with your co-founder.** *Asked:* Claude plays a buyer who says the price is too high; then names the line an investor would attack. *Claude as the buyer (draft):* "Rs 500? DigiKhata is free, and my son does it for nothing." *Out of role:* an investor attacks the WhatsApp line first: you can't price below Rs 1,900 with per-entry replies, and the rate is set by Meta, not you. Your price survives only with the daily-summary design, or at about Rs 2,000 against the munshi. *Say:* "If WhatsApp's rate doubles, my per-entry design loses Rs 3,000 a shop, so I don't build it that way."

**6. Improve, check and commit.** Yours.

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7.5 | 6 of 6 tests pass, seen failing first; every input labelled; the biggest line was found and checked against Meta's own pricing page (the Pakistan rate itself is from a news report). Loses points: no interviews, so no quoted price; volumes guessed; step 6 tokens not measured. |
| Safety and privacy | 10 | No customer data; synthetic "typical shop"; sources linked. |
| Clarity | 9 | `npm run month` prints the month and the sensitivity table; `first-price.md` shows the options side by side. |

## Practice questions

Not taken. I chose to skip the practice questions for now.

## What I would do differently

*(founder writes one line)*

## Reflection

- **What I learned:** *(founder writes)*
- **What was hard and how I got past it:** *(founder writes)*
- **What I will learn next on my own:** *(founder writes)*
