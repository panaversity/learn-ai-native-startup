# The review screen

One page, inside the person's AI app. It is on two tools that already answer in words: `list_open_questions` and `review_close`. Since step 38 the same page also draws `show_dashboard`: see `docs/parts.md`.

**Drafted by the AI on 2026-12-23.** The step asks the founder to sketch this. Change what you disagree with.

## The one decision each person makes

| Person | Decision | Why a screen beats text |
| --- | --- | --- |
| Owner | For each unclear payment: do I have its bill, and if not, what was it? | Ten questions one by one in a chat take twenty messages |
| Accountant | Is this month right, and do I sign it? | Entries are read as a table, not as sentences |

## What the owner sees

- How many questions wait. Each with its date, amount and the bank's words.
- A suggestion with its reason, when there is one: "The owner said this about the same bank text on 2026-10-20". It is there only if every earlier answer about that text was the same. No model makes it.
- **For money that went out, the bill first:** a button that opens our page for its photo. Writing an answer there means that there is no bill. The founder decided this on 2026-12-30.
- Three choices: use the suggestion, write another answer, or "I don't know". Nothing is chosen in advance.
- **Send answers.** Only what was chosen is sent. What isn't chosen stays.

Each choice is saved as it is made, for this person in this shop, for 30 days. They can go on in another AI app.

## What the accountant sees

- The month, and how the bank statement starts and ends.
- **First what is still open**, with the reason. That is where judgment is needed.
- Then every entry: date, what, from and to, amount.
- A note, **Approve and sign**, **Send back** and **Look again**. Signing asks once more, because a closed month can't be changed.

If the month is too large for the screen, it says so and links to our page. Nobody signs a list they can't see all of.

## What each action calls

| Action | Tool | Role | The model sees the tool |
| --- | --- | --- | --- |
| Open, refresh | `list_open_questions`, `review_close` | owner or reviewer; reviewer | yes |
| Choose or write | `save_review_draft` | owner | no |
| Send a photo of the bill | `send_bill`, for the link | owner | yes |
| Send answers | `answer_question`, once for each | owner | yes |
| Approve, send back, and about how many minutes it took, if they want to say | `decide_close` | reviewer | no |

Hiding a tool protects nothing. Every call is checked on the server, like any other.

## Who can sign from a screen

**Nobody now.** The founder decided on 2026-12-31 that months are signed on our page only, so the screen shows the month and leads there. What follows applies only where `SIGN_IN_CHAT` is `on`: see `long-work.md`.

`decide_close` needs a ticket. It names one person, one month and exactly the entries shown, and lasts 30 minutes. It goes to the screen in `_meta`, the part of an answer that isn't meant for the model. **We rely on the AI app for that, and can't check it.** So a ticket goes only to an app that this accountant let sign when they connected it. In any other app the screen shows the month and leads to our page. After each signature by an app, the accountant gets an email. The audit log says `screen` for these approvals and `direct` for the ones on our page.

## The text answer

The same facts and the same actions, for apps without screens: the questions with IDs and suggestions, answered with `answer_question`, or with a photo through the link from `send_bill`; the entries and open lines, with a link to our page where the accountant signs in and decides.

## The page behind an emailed link

It draws the month with the same component, `src/screens/review.tsx`, as a plain form without scripts. It always shows every entry. The rest of the chat screen, such as drafts, isn't there.

## Limits

- The facts sent to the screen stay under 40,000 bytes.
- Text from records is shown as text, never run.
- An answer older than five minutes is read again before anything can be signed. A chat can be opened days later.
- After a click, the chat hears that it happened, never what was written.
- It works by keyboard, says what each control is, and fits a phone 320 pixels wide.
- It uses the AI app's colours and fonts, light and dark.
