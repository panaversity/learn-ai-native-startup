# Platform policy

**A draft by the AI, 2026-12-25. This is the founder's policy to write.** The step asks the founder to write it, because it says what we promise about people's data. Change what you disagree with, then change the code to match: the tests read the code, not this page.

## The workers

| Worker | Its job | Its tools | Model | Data it sees |
| --- | --- | --- | --- | --- |
| `bookkeeper` 1 | Talks with one member: records an expense, answers questions about money, starts a close | The twelve in `src/tools/index.ts`, called `tools`, and the steps they need at the door | Yes, `converse` | Customer-financial, personal |
| `closer` 1 | Closes one month: matches, asks, sends to the accountant, posts what they signed | Read the month, match, propose the close, post what was approved | None. It is code | Customer-financial, personal |
| `triager` 1, ours | Sorts one report from a customer | Sort it, write it on our desk | Yes, `triage` | One masked report at a time |
| `renewer` 1, ours | Sees that a shop's time runs out | Write it on our desk | None. It is code | A shop's ID and a date |

What none may ever do: approve, settle an unknown posting, answer its own question, bring records in, take an expense back, invite or remove a person, make a key.

## The data

| Class | What is in it | Example |
| --- | --- | --- |
| **public** | Nothing about a customer. Our own words, made-up test data | The golden set |
| **customer-financial** | A shop's amounts, suppliers, months and accounts | A bank line |
| **personal** | Anything about a person: a name, a number, a wage, a photo of a receipt, a chat | "Paid Ali 200" |

A chat or a receipt is always both of the last two. We can't know beforehand what an owner will write, so we never treat a message as less.

## Which model may see what

| Model | public | customer-financial | personal | Why |
| --- | --- | --- | --- | --- |
| Claude Sonnet 5.5, Claude Haiku 5.5 | yes | yes | yes | **To be checked by the founder** in Anthropic's commercial terms: no training on our data, and how long it is kept |
| gpt-oss-120b on Workers AI | yes | **no** | **no** | Its trial hasn't been run, and Cloudflare's terms for Workers AI haven't been read for this. Open weights say nothing about who can see a request: that depends on the host |

- If no allowed model is up, the worker says it couldn't finish. It never goes to a model that isn't allowed.
- AI Gateway's log keeps counts, cost and model, and not what was said (`cf-aig-collect-log-payload: false`). That header doesn't change what Logpush sends elsewhere, so Logpush stays off.

## Who may change what

- A new model, or a wider column in the table above: the founder, with a reason in the decision log.
- A worker's contract: the founder, by reviewing the change in `src/platform/workers.ts`.
- Pausing a worker for one shop: an owner of that shop, on `/keys`.
