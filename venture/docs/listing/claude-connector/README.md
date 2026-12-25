# Claude's directory: our connector

**Draft, not submitted.** Rules read on 2026-12-25: [submission](https://claude.com/docs/connectors/building/submission), [review](https://claude.com/docs/connectors/building/review-criteria). Read them again on the day.

## The listing

**Name:** CloseBook

**One line** (at most 200 characters): Get your shop's month ready for the accountant: see how far the close is, answer what is unclear, and ask about your costs.

**Description** (at most 2,000 characters):

> Each month a small shop has to sort its bank lines, find its receipts and explain odd payments before its accountant can close the books. CloseBook does the preparing, and a qualified accountant checks and signs.
>
> In Claude you can:
> - ask how far a month is, and what holds it up
> - answer the open questions on one screen
> - ask what you spent or earned, and see which bank lines an amount comes from
> - record an expense, with a photo of its receipt
> - start the close of a month
>
> An accountant can see every entry of a month before signing. A closed month can't be changed.
>
> You need a CloseBook account. What you see depends on your role in the shop. CloseBook moves no money and gives no tax advice.

**Categories:** finance, productivity. *Choose from the list in the portal.* **Slug:** `closebook`. It can never be changed.

**Reads or writes:** both. **Sign-in:** required, OAuth 2.0. **API:** our own. **Health data:** no. **Sponsored content:** no.

## Screenshots

Three to five PNGs, at least 1,000 pixels wide, only our screen and never the prompt. From Claude, with the made-up shop. The words go in a field of their own.

| File | Prompt to give beside it |
| --- | --- |
| `questions.png` | What do you still need to know from me? |
| `review.png` | I want to look at November before I sign it. |
| `overview.png` | Where does our money go, and are we growing? |

*None taken yet: it needs staging and a paid Claude plan.*

## Data statements

From `venture/docs/security/` and the privacy notice. Change them there first.

- **Used:** what a tool needs, such as a month, a question or an expense. We don't ask for the chat, its memory or files.
- **Kept:** the shop's books, and who decided what. For how long: *the founder hasn't decided.*
- **Shared with:** `security/subprocessors.md`. Nothing is sold.
- **Between shops:** nothing.

## Every rule, and where we stand

| Rule | We | Where |
| --- | --- | --- |
| Remote, over https | **not yet** | no production server |
| OAuth 2.0 | meet it | `product/test/mcp/` |
| Each tool has a title and says if it only reads or can destroy | meet it | a test reads the list |
| Reading and writing are separate tools | meet it | `product/docs/mcp-tools.md` |
| Tool names of at most 64 characters | meet it | the longest has 19 |
| Descriptions don't steer Claude or call other tools | **look again** | some say what to use next, such as "after review_close". That is about our own tools |
| Every tool answers, and errors say what to do | meet it here | not seen on a real server |
| Answers of a sensible size | meet it | long lists are cut, and say so |
| No chat, memory or files of the person taken | meet it | the input schemas |
| Server and service have the same domain | **not yet** | no domain |
| Moves no money | meet it | there is no such tool |
| Links that we open are ours, and listed | **not yet** | give the production address |
| Public help page, privacy notice, support address, icon | **only the icon** | `venture/plugin/.claude-plugin/icon.png` |
| Every tool tried in Claude | **not yet** | the founder must confirm it truthfully |

## If a reviewer asks for access

They write by email. **Never put a sign-in into the portal or this file.** See `../test-account.md`.
