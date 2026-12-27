# Screens: the review screen (step 22)

Drafted with my AI (20 Dec 2026); the founder owns every decision marked **TO CONFIRM**.

## Why a screen here

The moment is a review: a list of open questions, each with the worker's suggestion, that a
person accepts or corrects before a close goes on. In text that is a long back-and-forth and
easy to get wrong; a glance and a click is what the job needs. Apps without screens still get
the full text answer.

## What the person sees

- The month and the company's display name (never an id), and the as-of date.
- Each open question with the worker's suggestion and the reason for it.
- A text box for their own answer, and two buttons per item: **Accept the suggestion** and
  **Use my answer**.
- **Submit review**. An **Approve the close** button only when the person may approve *and*
  one close intent is really waiting; its id comes from the server, never from the screen.
- A status line (`role="status"`, polite) that says what was sent and what the server said.

## What each action calls, and which role it needs

| Action | Tool | Role checked on the server |
| --- | --- | --- |
| Open the screen | `review_open_questions` | any member (`read_books`) |
| Accept or correct an item | `submit_review` (screen-only, hidden from the model) | owner (`answer_question`); the case file records it as the person's confirmed act |
| Save a half-finished review | `save_review_draft` (screen-only) | owner (`answer_question`) |
| Approve the close | `approve_close` | owner or reviewer (`approve_close`), re-checked by the door |

Hiding a tool from the model is not protection: every call above is checked in code as the
signed-in person, and a viewer calling `submit_review` directly is refused.

## The text answer behind the screen

The `review_open_questions` result carries a complete text answer: each item, its suggestion
and reason, the exact replies that accept or correct it ("accept 1", "correct 1: ..."), and the
approval line only when an intent is waiting. Apps that show no screen can do the same review
by text, through the same tools.

## Where the data lives

- The review payload: built per call from the caller's own company and period, capped at
  `MAX_SCREEN_PAYLOAD_BYTES` (16 KiB); items that would overflow are dropped and counted, never
  truncated mid-text.
- A half-finished review: in the person's own Durable Object, named
  `org:<orgId>:user:<userId>` from the verified company and person, so it resumes in Claude or
  in ChatGPT and no other person can reach it.
- Nothing customer-written is put in the page as code: every text is escaped and shown as text.

## Theme, accessibility and size

- The host's theme: CSS variables with fallbacks, a `data-theme` set from the host's
  `hostContext.theme` on `ui/notifications/tool-result`, and `prefers-color-scheme` as a fallback.
- Keyboard alone: real buttons and labels, visible `:focus-visible` outlines, `aria-label`s,
  a live status region, and a one-column layout under 480 px.

## TO CONFIRM (the founder's decisions)

1. **React or no build step?** **DECIDED 22 Dec 2026: no build step** - one self-contained HTML resource.
   The academy default is React bundled with `build:screens`. This
   product core is framework-free and the screen is one self-contained HTML resource with no
   dependency, which the tests can check without a browser. If you keep React, the renderer in
   `src/screens/review.ts` is swapped for a React component and the payload and tool contracts
   stay the same; record the choice in `venture/docs/decision-log.md`.
2. **The payload budget:** **DECIDED 22 Dec 2026: 16 KiB.** 16 KiB is proposed. Choose it from what the screen must show at once.
3. **What the screen shows before approval:** **DECIDED 22 Dec 2026: the questions and the pending intent only** (no month totals for now). Now the questions and the pending intent only.
   Should it also show the month's totals, so the reviewer sees what they are approving?
