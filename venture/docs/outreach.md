# Outreach: templates, cadence and the schedule

Prepared by the AI on 21 Dec 2026. **You approve every batch before anything is sent.**
Contact details stay outside Git (the tracker holds IDs, segments and status only).

## The tracker (in Git, no personal details)

| Column | Example |
| --- | --- |
| id | `T-014` |
| segment | accountant / retailer / association |
| status | `new`, `contacted-1`, `contacted-2`, `replied`, `call`, `pilot`, `no` |
| date | 2026-12-21 |

Names, numbers and emails live in your own private file, joined by `id`.

## Templates (drafts - your words win)

**First message (short, specific):**

> Subject: a question about closing your clients' books
>
> Hi - I'm building Ledger Desk, a monthly bookkeeping close for small retailers. You
> already serve shops like these, so I'd like your view: what takes the most time in
> their close? If it is useful, I'll show you a working month in 15 minutes.

**Follow-up 1 (after 4 working days):** one sentence, a new fact or a smaller ask.

**Follow-up 2 (after 7 more days):** the last one - "should I close this for now?"

## Cadence (at most two follow-ups)

Day 0 first message -> day 4 follow-up 1 -> day 11 follow-up 2 -> stop.

## The schedule (you choose one)

- **Option A - a Cron Trigger in `venture/product/`:** the Worker drafts each batch
  from the tracker and waits for your approval. Contact details arrive from a
  Worker secret, never the repo.
- **Option B - a scheduled Claude task:** the same draft-and-wait, run in a session.

Choice: _to fill_.

## The rules I must check myself

Unsolicited messages are regulated in my country (and in the recipient's). I check the
current rules before sending - this document does not state them for me.
