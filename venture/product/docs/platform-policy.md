# Platform policy

Drafted with my AI (20 Dec 2026). **The policy is mine to decide**: every line marked TO CONFIRM
is a proposal until I confirm it. The code enforces what is written here (`src/platform/`,
`src/api/`).

## The workers

| Worker | Its job | Tools | Allowed actions | Data classes |
| --- | --- | --- | --- | --- |
| `categorizer` | Categorize one bank line | `ask_books` | `read_books` | `customer-financial` |
| `close-worker` | Run and finish a month's close | `start_close`, `get_job_status`, `get_close_status`, `list_open_questions` | `read_books`, `start_close` | `customer-financial` |
| `questions-worker` | Ask the owner and record their answers | `list_open_questions`, `answer_question`, `review_open_questions`, `submit_review` | `read_books`, `answer_question` | `customer-financial`, `personal` (the owner's words) |
| `reviewer-worker` | Prepare the review; never approves for a person | `get_close_status`, `review_open_questions` | `read_books` | `customer-financial` |

Only a person approves: no worker has `approve_close` in its contract.

## The data classes

- `public`: nothing about a customer (documentation, model lists).
- `customer-financial`: a company's books, bank lines, entries, totals, receipts.
- `personal`: a person's words, phone number, sign-in details, the owner's answers.

## Which models may see which class

| Data class | May go to | Never |
| --- | --- | --- |
| `public` | any registered model | - |
| `customer-financial` | models whose provider terms allow it (provider list agreed 22 Dec 2026 in the decision log; the exact per-provider rows in this file are still marked TO CONFIRM) | any model not allowed for it, even as a fallback |
| `personal` | models allowed for `personal` (TO CONFIRM) | the same |

The router checks the class against the registry on every call, fallbacks included
(`src/platform/model-router.ts`). Every call goes through AI Gateway in deploy, with the
gateway's logs and limits.

## API scopes

| Role | Scopes a key may carry |
| --- | --- |
| owner | any action except `approve_close` |
| reviewer | `read_books` |
| viewer | `read_books` |

A key never carries `approve_close` (DECIDED 22 Dec 2026): only a signed-in person approves a close.
The rate limit is 60 calls a minute per key (DECIDED 22 Dec 2026).

A key is shown once, stored as a hash, scoped, revocable (a revoked key is refused at the next
check, inside the door too), and rate-limited per key. The key decides the company; no request
carries a company id.

## Events a customer may subscribe to

`close.waiting_for_you`, `close.ready_to_approve`, `close.completed`, `close.timed_out` - ids and
a fixed summary only, never record contents. Webhooks are signed, retried, and replay-safe by
event id.

## TO CONFIRM (the founder's decisions)

1. Each model provider's terms for `customer-financial` and `personal`, and the final allowed lists.
   **DECIDED 22 Dec 2026:** allow a model for `customer-financial` or `personal` only when its provider's
   terms allow that data; the final list follows from the terms, not from preference.
2. The rate limit per key (the code uses a window the caller sets; 60 calls a minute is a proposal).
   **DECIDED 22 Dec 2026: 60 calls a minute per key.**
3. Whether a key may ever carry `approve_close` (today a reviewer's key can, and the person's role
   is re-checked by the door). **DECIDED 22 Dec 2026: no - a key may never carry `approve_close`; only a
   signed-in person approves.**
