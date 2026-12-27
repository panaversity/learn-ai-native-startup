# Long work, events and irreversible actions (step 23)

Drafted with my AI (20 Dec 2026); the founder owns every decision marked **TO CONFIRM**.

## The long work

| Tool | What runs | Task handle | Fallback for apps without Tasks |
| --- | --- | --- | --- |
| `start_close` | the step 19 monthly-close Workflow | the Workflow's stable process id, `company:<companyId>:close:<yyyy-mm>` | `get_job_status({ period })` |
| `tasks/get`, `tasks/cancel` (JSON-RPC) | read or stop that Workflow | the same id | `get_job_status`, or a cancel request to support |

The task is not a second process: the Workflow's run is the work, and its id is the handle, so a
second start finds the first and a month can never close twice.

## The events

| Event | When | Who gets it | What it carries |
| --- | --- | --- | --- |
| `close.waiting_for_you` | the Workflow reaches `waiting-owner` | subscribers of that company | company, period, a fixed summary, an id |
| `close.ready_to_approve` | it reaches `waiting-review` | subscribers of that company | the same |
| `close.completed` | the close is delivered | subscribers of that company | the same |
| `close.timed_out` | the review expired | subscribers of that company | the same |

Events are published through a queue, so no tool call waits on a subscriber. They carry ids and
a fixed summary only: never a question, an entry, an amount or any record content. Apps without
Events see the same state on the step 22 screen or through `get_job_status`.

## Irreversible actions, and the question before each

| Action | Why it can't be undone from the chat | The question |
| --- | --- | --- |
| `approve_close` | it lets a posting proceed and the close move on; the books keep the record | "Approve close action `<intentId>`? This lets a posting proceed." |
| `close_period` (the door's close) | the month is locked | "Close `<period>`? It locks the month." |
| `record_expense` | entries are not deleted, only reversed | the receipt hash is the evidence; over the approval threshold the door refuses without a reviewer |

Each confirmation is sealed with an HMAC and bound to the company, the person, the tool, the
arguments and an expiry (10 minutes, proposed). It is claimed once. Apps that can't show a form
use the two-call fallback: the first call returns a six-digit code, the second sends it back.

## Authority at run time

Before delivering an approved close, the Workflow re-reads the reviewer's membership. A
reviewer removed or demoted mid-run stops the close with a clear reason, and nothing is
delivered. The same re-check runs when a confirmation is decided.

## TO CONFIRM (the founder's decisions)

1. **The confirmation lifetime:** **DECIDED 22 Dec 2026: 10 minutes** for the in-chat confirmation; the signed link stays 7 days. 10 minutes is proposed. Should an approval link live longer
   (the signed link from step 20 lives 7 days) while the in-chat confirmation stays short?
2. **Which actions need a confirmation:** **DECIDED 22 Dec 2026: only `approve_close`**; `record_expense` keeps the door's threshold. Now `approve_close`. Should `record_expense` above a
   smaller amount than the door's threshold also ask?
3. **Who receives events:** **DECIDED 22 Dec 2026: every subscriber of the company.** The person, the company's owners, or every member? Now every
   subscriber of the company, and the AI app subscribes on the person's behalf.
