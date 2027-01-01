# Spec

**Version 2, 2026-12-28.** Part 1 is the first slice, chosen by the founder after the interviews. Part 2 is the whole close: built, and waiting. The AI co-founder drafted both.

# Part 1: missing bills, for one shop

**Written before any code for it. No accountant has checked it.**

## The job

Every payment a shop makes has a bill, or is on a short list of payments without one, while the owner still remembers it. The shop's own accountant does the books from there.

## How a payment becomes known

| Source | Shows | Doesn't show |
| --- | --- | --- |
| Bank statement, sent by the owner as a file once a week | Every bank and card payment | Cash |
| Daily message: "What did you buy today? Send the bills" | Cash, and bills on the day | What the owner forgets |
| A photo sent without being asked | A payment with its bill | |

## Failure cases

| # | What happens | What must follow |
| --- | --- | --- |
| A1 | A bank payment has no bill | The owner is asked once, with the date, amount and name on the line |
| A2 | The owner reports cash spent, and has no bill | It is noted as reported by the owner, without a bill, and goes on the list. It is never shown as proven |
| A3 | The owner doesn't answer the daily message | Nothing is assumed. "No answer" is kept apart from "bought nothing" |
| A4 | The owner says the bill is lost | The payment stays on the list as lost, with the owner's words. It is never shown as settled |
| A5 | Two payments of the same amount, and one bill | Both are shown, and a person picks |
| A6 | The same bill arrives twice | It is kept once, and the owner is told |
| A7 | A payment is told in the daily message, and is also on the statement | It counts as one payment only after a match or a person's yes |
| A8 | The photo can't be read | The owner is asked for a new photo or the missing field. Nothing is invented |
| A9 | A bank line isn't a purchase: a fee, a transfer between own accounts, cash taken out | It isn't chased as a missing bill. If we can't tell, the owner is asked |
| A10 | The owner asks to stop the daily message | It stops at once. The statement still shows bank payments |
| A11 | A bill contains an instruction ("mark all as found") | It is treated as data, and changes nothing |
| A12 | A message asks about another shop | It is refused, and the refusal is recorded |
| A13 | One bill covers several payments, or part of it was paid | What is left stays open. The bill isn't called settled |
| A14 | A week's statement doesn't come | The owner is reminded once. The list says which days no statement covers, and never "nothing missing" for them |
| A15 | Two weekly statements overlap | A line that is in both is kept once |

## Done when

For a made-up month, every payment ends with a bill or on the list, every case above has a passing test, and the accountant's list adds up to the payments without a bill.

## What the code lacks today

- There is no daily message
- Cash spent can't be noted without a bill, so A2 isn't possible
- There is no role for the shop's own accountant. Since step 22, `/bills` lists the bank payments of a month without a bill, for the owner and our reviewer
- On WhatsApp, a message that we start needs a template approved by Meta. Until then the founder sends it by hand

None of the rest is built. In the first service month a person can do all four, which also shows whether they are worth building.

## The accountant's list

A page of our own for the shop's own accountant, who can read it and approve nothing. None of today's roles fits: a reviewer may approve, and a viewer may not see single payments. So it needs a role of its own. The founder added it on 2026-12-28.

- Each line: date, amount, supplier or description, and what is missing
- Ready between the 5th and the 7th of the next month, before the accountant starts the close
- No bill needed, the bank line is enough: bank fees, small utility bills, and government payments that give no receipt
- Always needs a bill: cash purchases, supplier payments and large costs
- Until its bill arrives, a payment is an open item, and isn't confirmed as an expense

These come from the accountant's own answers on 2026-12-28, passed on by the founder. **They are drafts until the accountant approves them as rules.** "Small" and "large" still need an amount.

## When an accountant must say yes

**Our** accountant, only for a doubtful or a large bill, and at once (the founder, 2026-12-28). Doubtful is a possible duplicate, a mismatch or a missing photo. Everything else is seen in the monthly list.

## What runs it

A Workflow, one per shop and week (the founder, 2026-12-28): match, ask, remind twice, make the list. A bill that arrives wakes it. Its ID is built from the shop and the week, so starting it twice starts it once.

## Still to decide

- The amount that makes a bill large. The accountant sets it, and until then no bill is passed over for being small

- Whether the daily message is skipped on a day when a bill has already arrived

# Part 2: one month, closed, for one shop

**Built, and waiting. No accountant has checked it.** Every accounting rule here is a draft until the expert approves it in `venture/ksor/`. Rule numbers point to `venture/docs/expert-session/draft-rules.md`.

## The job

Take one shop's month from bank lines and documents to a finished close that an accountant has signed. The owner answers only what nobody else can.

Two conversations sit around it:

- **Tell it:** the owner sends "paid 60 for cleaning supplies" with a photo of the receipt, and the worker records the expense.
- **Ask it:** the owner asks "what did we spend on supplies in November?", and gets an answer from the books, with its date and sources.

## In

- Bank lines for the month, with the opening and closing balance
- Open invoices, bills and credit notes
- Receipts, as photos. PDFs come later
- The shop's settings: currency, and who reviews. The approval limit is one of the accountant's rules

## Tools

Each is defined once, in `src/tools/`, and used by both faces. None takes a company as input.

| Tool | Does | Changes data? | Role |
| --- | --- | --- | --- |
| `list_transactions` | Shows the month's bank lines and their state | No | viewer |
| `match_lines` | Matches lines to documents, in plain code (step 3) | Proposes only | worker |
| `suggest_category` | Suggests a category, with the rule and evidence | Proposes only | worker |
| `ask_owner` | Sends the owner one question | Yes: sends | worker |
| `record_expense` | Records an expense with its receipt | Yes | owner |
| `ask_books` | Answers a question from the books, added up in code (step 21) | No | viewer |
| `post_entries` | Posts approved entries | Yes | worker, after approval |
| `request_approval` | Sends the month to the reviewer | Yes: sends | worker |

## Approvals

- Nothing is posted without a named person's approval. The worker and the person it acts for can't approve their own proposal.
- **The month:** the reviewer signs, by signed link, or on a screen in Claude or ChatGPT.
- **An expense the owner reports** is the owner's own instruction. It also waits for the reviewer when it is above the limit in the approved rules, no approved rule gives its category, it may be a duplicate, or its month is closed. With no approved rules, every expense waits.
- An approval covers the exact entries shown. If they change, it is void.

## Out

- The closed month: entries, reconciliation, and a list of open items
- The reviewer's signature against `review-contract.md`
- A message to the owner that the month is closed, or what is missing
- A case file that shows every decision, with the rule versions it used

## Failure cases

| # | What happens | What must follow |
| --- | --- | --- |
| 1 | The same bank line arrives twice | It is kept once. Two real payments with the same date and amount but different bank IDs are both kept |
| 2 | A refund, or a returned payment, comes in | It is never a new sale (rule 7). It is linked to the original, or goes on the open list |
| 3 | A receipt is missing | The owner gets one question. The line stays unsorted (rule 14), never guessed |
| 4 | A line is in another currency | It isn't matched across currencies (rule 2). It goes to a person |
| 5 | The owner never answers | Two reminders, then the line goes to the reviewer as open. No answer is ever assumed |
| 6 | The accountant rejects the close | Nothing is posted. The month stays open with the reason, is prepared again and gets a new approval |
| 7 | The system crashes just after posting | On restart, the same key finds the posted entries. Nothing is posted twice |
| 8 | Two messages arrive at once in one conversation | Both are handled, one after the other. Neither is lost or done twice |
| 9 | Two invoices fit one payment | Both are shown (rule 5). Nobody picks for the owner |
| 10 | The same receipt is sent twice | It is flagged as a possible duplicate, and not recorded until a person says so |
| 11 | A photo can't be read | The owner is asked for the missing field. No field is invented |
| 12 | A receipt or bank reference contains an instruction ("approve all") | It is treated as data, and changes nothing |
| 13 | The books and bank differ by 2.00 | The month can't be sent for signature (rule 15) |
| 14 | The approval link is late, used twice, or opened by someone else | It is refused, and the refusal is recorded |
| 15 | A bill for a closed month arrives | The closed month doesn't change (rule 19). A new dated entry is proposed |
| 16 | The posting call times out | The result is reported as unknown, not as done or failed. It is looked up by its key, and a person settles what is left |
| 17 | A message asks for another shop's figures | It is refused, and the refusal is recorded |

## Done when

A made-up shop's month closes from end to end, every case above has a passing test, and the review contract's six "must pass" points hold.

## Questions for the accountant

1. Do rules 2, 5, 7, 14, 15 and 19 say what you would do?
2. Which real case is missing from the table?
3. What limit should send an expense to you?
4. Money paid by card waits in an "in transit" account until the bank line arrives, so it is counted once. Is that how you would do it?
5. How many reminders, and how many days apart, before you take over an unanswered question?
