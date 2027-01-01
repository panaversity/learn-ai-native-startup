# The parts of a screen made for one question

`show_dashboard` puts one to four approved parts on one screen. The AI app's model picks the parts. **It never gives a value.** The server reads each one as the signed-in person.

**Chosen by the founder on 2027-01-01,** from five that the AI had drafted. The founder first wrote down three questions as a shop's owner, then took out `figure`: one amount is just as clear in words, and the AI has one choice fewer. **There are no pilot customers yet.** Replace these questions with real ones, and take out a part nobody needs.

## The questions

| Question | Whose | Part |
| --- | --- | --- |
| "Which bills of this month haven't come yet?" | the founder | list to do |
| "Which payments wait for my answer?" | the founder | list to do. Asked alone, the questions' own screen answers it (`list_open_questions`) |
| "How far is the month: with the accountant, or closed?" | the founder | status board |
| "Where does our money go?" | the AI's guess | comparison |
| "What got more expensive than last month?" | the AI's guess | comparison, with a month to compare |
| "Are we growing?" | the AI's guess | trend |
| "Which months are done?" | the AI's guess | status board |
| "I've been away. What do I have to do?" | the AI's guess | list to do, status board |

## The four parts

| Part | Answers | What it can show, and nothing else | Asks for the role of |
| --- | --- | --- | --- |
| `comparison` | Made of what? | spending by category or supplier, income by category, and another month beside it | `ask_books` |
| `trend` | Up or down? | income, spending, profit or cash, for 3 to 12 months | `ask_books` |
| `status_board` | How far? | the close of each of up to 12 months | `get_close_status` |
| `to_do` | What do I do now? | the owner's open questions, or the months the accountant must sign | `list_open_questions`, `review_close` |

## Is one of them an open screen in disguise?

No. There is no free text, title, colour, link or number in the input, and an unknown field is refused. The closest to "too broad" is `comparison` by supplier: names of suppliers come from receipts. They are shown as text and never run.

## What they miss

- **Profit of two months side by side.** `ask_books` gives it in words, without a screen.
- **What will happen:** "Can I pay the rent next month?" We don't forecast, and the AI is told to say so and to offer today's cash and costs: the founder's decision. An invented number is worse than none.
- **One supplier over a year.** `ask_books` answers one month at a time. Add it if owners ask.
- **Which customers still owe us** (udhaar, credit in a notebook). Later, says the founder: it isn't on a bank statement, so real shopkeepers must first tell us how they write it down. We do hold invoices a shop brings in, and no tool lists them.
- **Several shops side by side,** for an accountant. Each connection holds one shop, on purpose. An accountant's own board belongs on our page, not in a chat: the founder's decision. That page isn't built. Today our page shows one shop at a time, with a button for each other one.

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
