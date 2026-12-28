# First price

**A placeholder of 2026-12-22, from the AI co-founder, not a price yet.** The step sets the price from what interviewees pay today, with their interview IDs. **Every input below is still guessed.** Five talks now give what owners pay (PKR 4,000 to 20,000 a month, tax work often included), and step 13 will use them. Don't quote this price to anyone.

## One job: one shop's month, kept and closed

Run `node report.ts 200` in `venture/toolkit/cost-model/` (Node 24).

| Part | Cost, US dollars | Label |
| --- | --- | --- |
| Model calls: sort 200 lines, explain 20 exceptions, 8 questions, 1 summary | 0.68 | guessed; model prices read from a price list, not the provider's page |
| Runtime | 2.00 | guessed |
| Review: 60 minutes at $40 an hour | 40.00 | guessed |
| **Total** | **42.68** | |

**Contribution I, one shop, one month:** at a placeholder price of $200, 200.00 − 42.68 = **$157.32**. It leaves out finding customers, support, payment fees and our own time.

(`market.md` assumes PKR 10,000 a month for Pakistan, the first country since 2026-12-28. Both are placeholders until shops tell us what they pay.)

## If one guess is wrong

| Input | Contribution at half | Contribution at double |
| --- | --- | --- |
| Price | 57.32 | 357.32 |
| Review minutes | 177.32 | 117.32 |
| Reviewer's hourly cost | 177.32 | 117.32 |
| Runtime | 158.32 | 155.32 |
| All token counts | 157.66 | 156.63 |

## The line that matters most

**Price** moves the contribution most. Among the costs it is **review time**; model calls hardly matter. If a review takes four hours, not one, the month costs $162.68 and leaves only $37.32.

- **Test the price:** "What did you pay for the books last month, and to whom?" (owner question 9)
- **Test the review time:** time the accountant checking one made-up month, with the review contract in hand.

## Replace the guesses

| Input | Where the real number comes from |
| --- | --- |
| Price | Interviews, quoted by ID |
| Lines and exceptions a month | Interviews, and the accountant |
| Review minutes and hourly cost | The accountant |
| Tokens | The step 6 eval, once it runs on a real model |
| Runtime | Step 18 |
