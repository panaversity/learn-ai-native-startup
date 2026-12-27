# Reviewing a close: the review screen and the approval link

This page is for the people who answer the worker's questions and the reviewer who
approves a close. It describes the review screen, what each button really does, the text
answer that stands behind the screen, and the signed approval link. It is checked against
`src/screens/review.ts`, `src/tools/registry.ts` and `docs/screens.md`.

## Why a screen here

The moment is a review: a list of open questions, each with the worker's suggestion, that
a person accepts or corrects before a close goes on. In plain text that is a long
back-and-forth and easy to get wrong; a glance and a click is what the job needs. Apps
without screens still get the full text answer, so the screen is a convenience, never a
requirement.

## What you see

- The month and your company's display name (never an id), and the as-of date.
- Each open question with the worker's suggestion and the reason for it.
- A text box for your own answer, and two buttons per item: **Accept the suggestion** and
  **Use my answer**.
- **Submit review**.
- **Approve the close** only when you may approve *and* a close action is really waiting.
  The id comes from the server, never from the screen.
- A status line that says what was sent and what the server answered.

## What each button calls, and who may do it

| What you do | What is called | Who may do it |
| --- | --- | --- |
| Open the review | `review_open_questions` | Any member (reading) |
| Accept or correct an item | `submit_review` (screen-only, hidden from the model) | Owner |
| Save a half-finished review | `save_review_draft` (screen-only) | Owner |
| Approve the close | `approve_close` | Owner or reviewer, re-checked by the door |

Every accept or correct is recorded in the case file as the person's own confirmed act,
exactly once per item and answer - a retry after a crash does not create a second record.

## If your app shows no screen

The `review_open_questions` result carries a complete text answer: every item, its
suggestion and reason, and the exact replies that accept or correct it:

- `accept 1` accepts item 1's suggestion.
- `correct 1: <your answer>` replaces it with your own words.
- When an approval is waiting: `approve <intentId>`.

You can do the whole review this way in any app, through the same tools.

## Where a half-finished review is kept

A draft is saved in your own storage object, named from your verified company and person
(`org:<orgId>:user:<userId>`). That means it resumes in Claude or in ChatGPT, and no other
person - not even someone in your company - can reach your draft.

## The size limit

The screen payload is capped at 16 KiB. If a month has more questions than fit, items that
would overflow are dropped and counted ("N more not shown") rather than cut off mid-text;
you can ask for the full list by text.

## The approval link

Beside the in-chat approval, a reviewer can approve from a signed link:

1. An owner asks for a link for one waiting close action and one reviewer. The link is
   signed with a secret, names the company, the action and the reviewer, and expires after
   seven days.
2. The reviewer opens it and sees the same review payload - the questions, suggestions and
   reasons - with **Approve** and **Reject** buttons. The page says plainly that they must
   sign in to the same company to decide.
3. At the decision the system checks that the signed-in person is the named reviewer, that
   they still have the owner or reviewer role, and that the link has not been used. A link
   works once; a second click is refused on purpose.

If an approval link does not work, do not reuse it: ask for a fresh one after confirming
the action is still wanted and the person is still a member with the right role.

## What is checked on the server

Hiding a tool from the model is not protection. Every call from the screen is checked in
code as the signed-in person, and a viewer calling `submit_review` directly is refused.
All customer-written text is escaped and shown as text, never run as code.

## Accessibility and theme

The screen follows the host app's light or dark theme, works with a keyboard alone (real
buttons and labels, visible focus outlines, a polite live status region), and lays out in
one column on a phone-width page.

## Honest limits

- A suggestion is only as good as the worker's input. When nothing proposes one, the
  screen says "No suggestion: answer in your own words."
- The approve button appears only when an intent is really waiting; it never invents one.
- Which apps show MCP Apps screens is not confirmed - the client matrix records
  `UNCONFIRMED` for every app read so far. The text answer always works.
