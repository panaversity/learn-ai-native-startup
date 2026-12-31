# Long work in the chat

What a person can start from their AI app, what they hear while it runs, and what needs their yes.

**Drafted by the AI on 2026-12-23.** On 2026-12-31 the founder kept the list of moments, and decided that months are signed only on our page.

## Which tools start long work

| Tool | How long | What it returns at once |
| --- | --- | --- |
| `start_close` | Days: it waits for the owner, then for the accountant | A job ID. An app that knows MCP Tasks gets it as a task handle |

Everything else answers within a call.

The job ID is the ID of the `MonthlyClose` Workflow run. It ends in 128 random bits, so nobody can guess another one. It still opens nothing alone: each look checks the token, the shop and the role.

## Which moments a person hears about

| Event | Who | When |
| --- | --- | --- |
| `close.waiting_for_you` | Owners | Questions wait for an answer |
| `close.ready_to_approve` | The accountant who was asked | A month waits to be signed |
| `close.ended` | Owners | The month is closed, was sent back, or needs a person |

**What we don't send:** "started", "matching" and "posting". Nobody has to do anything then.

An event carries the month, the job ID and one short sentence of ours. Never an amount, a name, a supplier or the bank's words. The app reads those with a tool, where the role is checked again.

The same moments also go by email or WhatsApp, as before. An app without Events misses nothing.

## What can't be undone

| Action | What we ask | How |
| --- | --- | --- |
| `approve_close`: sign a month | "Approve 2026-11 for Sample Hardware? 12 entries, 1 line left open. This locks the month." | The AI app asks the person. If it can't, we send them a code |
| Signing on the review screen | "Yes, sign it", after the first click | On the screen |
| Signing on our page | The button, after they sign in | On the page |

**Looked at, and not on the list:**

| Action | Why it asks nothing more |
| --- | --- |
| `record_expense` | It adds an entry, which an accountant can reverse. The founder chose to record small ones at once |
| `answer_question` | The accountant still sees the answer before anything is booked |
| `start_close` | Nothing is booked until the accountant signs |
| Sending a month back | It can be started again |

## Signing is only on our page

**The founder decided this on 2026-12-31:** the chat starts the close and says how far it is, and the accountant signs on our page, after signing in. So `SIGN_IN_CHAT` in `wrangler.jsonc` is empty. No AI app can be allowed to sign, and a permission given earlier counts for nothing. `approve_close` answers with the link to our page.

The confirmation below stays built and tested, because the step asks for it. It runs only where `SIGN_IN_CHAT` is `on`: in our tests, and in `npm run demo -- --fresh --ready --try-signing`.

## How a confirmation works, where signing in the chat is on

1. The accountant looks at the month with `review_close`. It gives a proposal ID.
2. `approve_close` with that ID signs nothing. It answers with a question.
3. The app shows the question to the person, and calls again with their answer.
4. We check the seal, the person, the role and the entries, and only then sign.

**The seal** (`requestState`) is signed by us. It names the company, the person, the tool, the exact arguments, the exact entries and a time: at most 20 minutes. Changing any of them makes it worthless. It isn't secret, and holds nothing private.

**Without elicitation**, `approve_close` sends the person a code by email, and gives the app the seal. The person types the code in the chat, and the app calls again with both. The code isn't in our answer, so a model can't confirm by itself. **ChatGPT doesn't pass the code on:** on 2026-12-31 it asked for it, got it, and never sent it to us. So there an accountant can only sign on our page or on the screen.

A month too long to show whole can only be signed on our page. So can any month, in an app that the accountant didn't let sign: `approve_close` then answers with the link.

The audit log says how each month was signed: `direct` on our page, `screen`, `confirmed` by the app's question, or `code`.

**What we can't check:** that the AI app really asked the person. For a code: that the model can't read their email.

## When a person leaves in the middle

Before it sends the month to the accountant, and before it books anything, the process looks up both people again. If the owner who started it or the accountant who must sign has left or changed role, it stops and says so to the owners. Removing somebody wakes a waiting process at once. An owner can start it again, and answers already given are kept.

## Which app gets what

From the [client matrix](https://modelcontextprotocol.io/extensions/client-matrix), read on 2026-12-23. None of it is tried in the real apps yet.

| App | Long work | Events | Confirmation |
| --- | --- | --- | --- |
| Claude on the web | Tasks | No: email, WhatsApp, the screen | Not in the matrix. We ask each app, on each call |
| Claude Desktop | `get_job_status` | No: the same | The same |
| Claude Code | Tasks | Yes, by asking us (poll) | The same |
| ChatGPT | `get_job_status` | Only by webhook, which we don't offer: the same | The same |

**Why no webhook yet:** our server would send requests to any address an app names. That needs guards, which belong to the security review. Until then ChatGPT gets the fallback.

## Limits

- Cancelling a task doesn't stop the close. It is the shop's work, not the app's. Nothing is booked without a signature.
- Task updates are taken and ignored: questions are answered with `answer_question` or on the screen.
- Events and jobs are kept until step 30 decides how long.
