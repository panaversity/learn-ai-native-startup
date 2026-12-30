# The connector's tools

What a person's own AI app, such as Claude or ChatGPT, can do in CloseBook. The code is in `src/tools/`, and the worker uses the same definitions.

**Drafted by the AI on 2026-12-22.** On 2026-12-30 the founder chose the three that a shop owner needs for missing bills: `list_open_questions`, `list_exceptions` and `record_expense`. The others stay, and are for the accountant or for later.

None of the three lists missing bills as such: `list_exceptions` shows payments that aren't clear. A list of payments without a bill comes with the first slice.

## Rules for every tool

- No tool takes a company or a person. Both come from the sign-in.
- The role is checked in code on every call, from `src/roles.ts`.
- An answer has a short text, then the same facts as fields. Text from records is marked as data.
- An error says what to do next.
- No tool pays or sends money. The one that signs, `approve_close`, asks the person first: see `docs/long-work.md`.

## The tools

| Tool | Use it when | Not when | Input | Output | Who | Hints |
| --- | --- | --- | --- | --- | --- | --- |
| `get_close_status` | "Is October done? What is it waiting for?" | You want the questions or payments themselves | month | status, open questions, unbooked lines | everyone | read-only |
| `ask_books` | Any question about totals: spending, income, profit, cash | You want one payment | what to ask, month, and optionally a month to compare, a grouping, one thing | exact total, date read, whether closed, gaps, entries | everyone; see below | read-only |
| `show_dashboard` | A question that needs more than one number: "Where does our money go? Are we growing?" | One simple fact: `ask_books`, `get_close_status` | one to four approved parts, and what each shows, from fixed lists: `docs/parts.md` | each part with its values, source and gaps | everyone, and each part asks for its own role | read-only |
| `list_open_questions` | "What do you need from me?" | Nobody was asked yet: `list_exceptions` | none | questions with IDs, suggestions and drafts | owner, reviewer | read-only |
| `send_bill` | "I have the bill for that payment" | There is no bill: `answer_question`. A new cost: `record_expense` | question ID | a link to our page for the photo | owner | read-only: the photo is sent on the page |
| `answer_question` | The owner has answered | The owner hasn't said it | question ID, answer | taken | owner | writes |
| `list_exceptions` | "Which payments are unclear?" | You want all payments | month | lines, with why | owner, reviewer | read-only |
| `find_double_payments` | "Did I pay anything twice?" | Payments that fit no invoice: `list_exceptions` | month | pairs, with the days between them. Never that one is a mistake | owner, reviewer | read-only |
| `list_transactions` | Looking up a payment | Totals | month | statement and lines | owner, reviewer | read-only |
| `search_documents` | "Does our policy cover lunch?" What the shop's papers or an approved rule say | Amounts or payments | the question in full | passages with document, lines and the version of a rule, or that the documents don't answer | owner, reviewer | read-only |
| `record_expense` | The owner has paid a cost | Paying someone | the receipt's fields; null for what isn't known | status, or an upload link | owner | writes |
| `start_close` | "Close November" | Asking how far it is | month | started or not, and a job ID; a task for an app that knows them | owner | writes |
| `get_job_status` | An app follows a close by its job ID | You only know the month: `get_close_status` | job ID | status, a sentence, whether it ended and why | owner, reviewer | read-only |
| `review_close` | The accountant wants to check or sign. Always first | Anyone else | month | the entries, open lines and a link to our page | reviewer | read-only |
| `approve_close` | They saw it and said to approve | Before they saw it | month, proposal ID, and in the second call the confirmation and code | signed, not approved, or a code was sent | reviewer | can't be undone |
| `save_review_draft` | Our screen only: a choice not sent yet | | question ID, choice, text | kept | owner | writes |
| `decide_close` | Our screen only: the accountant clicked | | proposal, decision, note, minutes (may be empty), ticket | signed or sent back | reviewer | can't be undone |

The last two are hidden from the model. That protects nothing, so they are checked like the others.

`review_close` shows the month and approves nothing. The accountant decides on our page after signing in, on the review screen, or in the chat, where `approve_close` asks them once more. Both ways in the chat work only if the accountant let that app sign when they connected it. `docs/screens.md` says why.

## Questions about money

The model picks the question. Code adds up, in cents. Every answer names its month, the day it was read, whether the month is closed, what is missing, and the entries it used. Nothing found is "not known", never zero.

An account can be marked `owner_only`, such as wages. A viewer doesn't see it anywhere. While a shop has such an account, a viewer gets no profit and no cash either, because the hidden amount could be worked out from them.

## Receipts

An AI app can't pass us a photo. `record_expense` without a receipt gives a link to a page of ours. It works for that person, for one hour, for one photo.

## What it can read, and one ready-made request

| Name | What | Who |
| --- | --- | --- |
| `closebook://accounts` | The chart of accounts | everyone, without owner-only accounts |
| `closebook://reports/2026-11` | One month: income, costs, profit, cash | owner, reviewer |
| `prepare_month_close` (a prompt) | Walks the owner through getting a month ready | the person chooses it |

## Errors

| Code | Means | Next |
| --- | --- | --- |
| `APP_MAY_NOT_SIGN` | The accountant hasn't let this app sign | They sign on our page, or connect the app again and tick the box |
| `NOT_PERMITTED` | This role can't | The accountant approves, the owner does the rest |
| `INVALID_INPUT` | An unknown field or a wrong form | Correct it and try once |
| `STOPPED` | Someone paused the worker | Wait for the owner |
| `EVIDENCE_STORE_UNAVAILABLE` | We can't write down what we do, so we do nothing | Try in a few minutes |
