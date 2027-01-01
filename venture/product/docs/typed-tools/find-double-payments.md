# find_double_payments

**Draft by the AI. Step 44 asks the founder to choose the activity and write this spec**, and there is no real experience yet to choose from. If the founder picks another, this tool can go: nothing rests on it.

- **What the model did:** read all lines of a month with `list_transactions`, compared dates, payees and amounts, and wrote what it found. That is many tokens in, and a sum it can get wrong.
- **Input:** one month. **Output:** pairs of payments, with the days between them and a number that both name. Never a verdict.
- **Reads only.** Owner and accountant. No model is called.

## A pair is shown if

1. Both are payments out, in the same currency and of exactly the same amount.
2. The payee's words are the same, without numbers, signs and capitals.
3. The second is in the month asked for, and at most 7 days after the first. The first may be in the month before.

## Not if

- Each names a number, such as an invoice's, and none is the same: two bills.
- The same amount came back from the same payee on that day or after.
- The bank's text holds no words.

## What it can't see

A double under another name, in another amount, or after more than seven days. Rent paid each week is shown each time. So it asks, and the owner says.
