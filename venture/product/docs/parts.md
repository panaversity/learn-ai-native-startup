# The parts of a screen made for one question

`show_dashboard` puts one to four approved parts on one screen. The AI app's model picks the parts. **It never gives a value.** The server reads each one as the signed-in person.

**Drafted by the AI on 2026-12-25.** The step asks the founder to choose the parts, from what pilot customers asked. **There are no pilot customers.** The questions below are the AI's guesses at what a shop owner asks. Replace them with real ones, and take out a part nobody needs.

## Questions no other screen answers

| Question (guessed) | Part |
| --- | --- |
| "Where does our money go?" | comparison |
| "What got more expensive than last month?" | comparison, with a month to compare |
| "Are we growing?" | trend |
| "Which months are done?" | status board |
| "I've been away. What do I have to do?" | list to do, status board |
| "What did we make, and is it more than in October?" | figure, with a month to compare |

## The five parts

| Part | Answers | What it can show, and nothing else | Asks for the role of |
| --- | --- | --- | --- |
| `figure` | How much? | income, spending, profit, cash, for one month, and the change from another | `ask_books` |
| `comparison` | Made of what? | spending by category or supplier, income by category, and another month beside it | `ask_books` |
| `trend` | Up or down? | income, spending, profit or cash, for 3 to 12 months | `ask_books` |
| `status_board` | How far? | the close of each of up to 12 months | `get_close_status` |
| `to_do` | What do I do now? | the owner's open questions, or the months the accountant must sign | `list_open_questions`, `review_close` |

## Is one of them an open screen in disguise?

No. There is no free text, title, colour, link or number in the input, and an unknown field is refused. The closest to "too broad" is `comparison` by supplier: names of suppliers come from receipts. They are shown as text and never run.

## What they miss

- **What will happen:** "Can I pay the rent next month?" We don't forecast. An invented number is worse than none.
- **One supplier over a year.** `ask_books` answers one month at a time. Add it if owners ask.
- **Unpaid invoices.** We hold them, and no tool lists them. The most likely sixth part.
- **Several shops side by side,** for an accountant. Each connection holds one shop, on purpose. An accountant's own board belongs on our page, not in a chat.

## Rules

- The same sums as `ask_books`: exact, in code. Null is shown as "not known", never as zero.
- Each amount says its month, its source, whether the month is closed, and what is missing.
- After eight lines the rest is one line, so that the sum stays right.
- A part this person's role can't see says so. The others stay.
- At most 24 different months on one screen, and 40,000 bytes.
- Blue is the month asked about, grey the one beside it. Every bar has its amount next to it. The trend has a table.

## Where a click goes

| Click | Calls | Shows |
| --- | --- | --- |
| Open, on a question | `list_open_questions` | the review screen, with a way back |
| Open, on a month to sign | `review_close` | the review screen for the accountant |
| Look now, on a running month | `get_job_status` | where it stands, said aloud by a screen reader |
| Look again, or Back | `show_dashboard` with the same layout | fresh values |

The status screen is this same screen with a status board on it. `get_close_status` stays without a screen: a question with one answer needs none.

## The text answer

The same facts: one sentence for each part, then all fields as data. Names from records stay in the data and never enter our own sentences.
