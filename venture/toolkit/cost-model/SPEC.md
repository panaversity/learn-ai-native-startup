# Cost model: one month of books for one kiryana shop (SPEC)

> **Drafted by Claude at the founder's request (10 December 2026).** The step asks the founder to write this spec and commit it before any code; Claude drafted it so the work could go on. **Read it, change what's wrong, and commit it as your spec.** The tests in `model.test.ts` were written from this spec first and seen failing before `model.ts` existed.

## The job

One **job** = one month of one shop's books kept and closed: every entry from the owner's WhatsApp messages and parchi photos, the owner's questions answered, and the month closed and reviewed.

## Parts of the job

| Part | Unit | Needs a model? | Reviewed by a person? |
|---|---|---|---|
| Parchi photo → proposed entry | per photo | Yes (reads an image) | Owner says yes to each; partner reviews the month |
| Text message → proposed entry | per message | Yes | Owner says yes to each |
| "Business or personal?" question to the owner | per question | Yes | Owner answers |
| Owner's question about the books (`ask_books`) | per question | Yes (wording); the numbers are computed in code | No |
| Matching bank lines (step 3) | per line | **No**, plain code | Owner decides ambiguous ones |
| Month-end close summary | per month | Yes | Partner reviews and signs (review contract) |

Each model part has: items per month, input and output tokens per item, the model. Each part also sends WhatsApp messages (replies to the owner), which Meta now charges for.

Other lines: runtime per month (Cloudflare, Neon), the partner's review minutes per month and their hourly cost, the price per month.

Every input is labelled **measured**, **quoted** (an interviewee or a public price list) or **guessed**.

## Rules

1. Prices (model tokens, WhatsApp per message, exchange rate) live in one object with the date read.
2. Cost per job = model cost + WhatsApp cost + runtime + review cost. Nothing else is added silently.
3. Contribution I = price − cost per job.
4. Money is computed in Pakistani rupees, rounded only when printed.

## Tests I want

1. **Sum of parts:** a job's cost equals the sum of its parts' costs, each part's cost checked by hand.
2. **Below cost:** a price below the cost gives a negative contribution.
3. **One change, one effect:** doubling the review minutes changes only the review line (and the totals), not the model or WhatsApp lines.
4. **Labels:** every input carries a label (measured, quoted or guessed).
5. **Free WhatsApp messages:** messages within the free allowance cost nothing; only those above it are charged.
