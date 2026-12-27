# Frequently asked questions

These are the questions a buyer's team asks us most, answered from what exists today.
Where something is not ready, the answer says so. Each answer names where you can read
more.

## What does Ledger Desk actually do?

It keeps the books and runs the monthly close for a small shop. You talk to the worker in
chat (or through Claude or ChatGPT), it reads receipts and records expenses through a
governed process, it prepares the month's close, asks you about anything unclear, and a
reviewer approves it. The first release is one outlet and one monthly close.

## Where is our data kept?

Your company's records are in Neon Postgres (separated by company with forced row-level
security), receipts are in Cloudflare R2 under your company's own prefix, conversations
and review drafts are in Durable Objects, and a month's close runs as a Cloudflare
Workflow. The exact region is a deploy setting: ask us for your deployment's region and
we will confirm it in writing. `data-and-deletion.md` has the full list of stores.

## Who can see our books?

Only your own company's people, by role (owner, reviewer or viewer), the reviewer you name
for your close, our team when needed to run the service, and model providers when the
worker reads or writes with a model. We never share your data with another customer, and a
cross-tenant test suite tries two companies against each other in every store.

## Do you train models on our data?

We do not use your data to train models, and we ask providers not to train on it. We send
only what a job needs. Prompt logging at our AI gateway is off at deploy. **This is not
fully verified yet:** each provider's data-use and retention settings must be confirmed,
and they are listed as a gap in our subprocessor list.

## Which AI models do you use?

Today the worker runs on Google's Gemini through our routing, with model access through
Cloudflare AI Gateway. The provider list is not final, and each provider's terms for
customer-financial and personal data are still to be confirmed. We never claim a model
that we have not wired in.

## Is SSO available?

Not today. Sign-in is email address and password (Better Auth), and team access is by
invitation from your owner. The SSO plugin is not wired in this deployment - it is a real
gap for enterprise sign-in requirements, not a hidden setting.

## Are you SOC 2 or ISO 27001 certified?

No. Ledger Desk holds no SOC 2 report, no ISO certificate and no other security
certification, and we do not describe ourselves as "certification-ready". What exists: forced
row-level security, the cross-tenant tests, the governed door's records of every action,
and an audit log that is append-only - whose live sign-in and role-change events are still
being wired. Our security page and framework review say what is done and what is not.

## Can the AI approve a close or post entries by itself?

No. Only a person approves: an owner or a reviewer, with a confirmation bound to the
company, person, tool, arguments and expiry, claimed once. No worker's contract includes
approval. Posting runs through the governed door as an owner action, with an idempotency
key saved before any side effect.

## What happens when the AI is unsure?

It asks. An unclear transaction becomes a question to the owner instead of a guessed
category, an unreadable receipt asks for a clearer photo, and a question about a future
period is refused plainly. It abstains rather than invent a number.

## Can we use it inside Claude or ChatGPT?

Yes - add the Ledger Desk connector by URL and sign in. Screens, Tasks, Events and Skills
appear only if your app supports them, and every screen has a complete text answer, so
nothing is lost. Which app supports what is not confirmed yet: our client matrix is
unconfirmed for every app as of 21 December 2026 because none was tested by hand yet.
`connector-and-plugin.md` has the details.

## Can our own software integrate?

Yes. The company-key API calls the same tools with an API key: keys are issued by an owner,
shown once, stored as a hash, scoped to actions, revocable, and rate-limited, and the key
identifies the company. The OpenAPI description is generated from the tool layer, and
webhooks are signed and replay-safe by event id. `api-and-integration.md` explains it.

## How do we get our data out, or deleted?

Ask us. There is no self-serve export yet: we confirm who is asking and prepare a copy of
your company's records. For deletion, we run the deletion against production, verify every
store, and send you the record - what was deleted, what was verified, and what we could not
delete and why. Append-only records are erased, not rewritten. `data-and-deletion.md` has
the steps.

## How long do you keep our data?

The periods are **proposals**, not decided: books and audit records 7 years (bookkeeping
and tax rules), receipts with the books, conversations and drafts 30 days, usage rows 12
months then aggregated without identity, logs the platform's shortest setting. A retention
job skips any class whose period is still a proposal, so nothing is deleted under an
undecided period.

## Is the privacy filter anonymization?

No. It is a measured layer: fixed-format rules found 100% of emails, phones, account
numbers and test secrets in our 100-case corpus, but 0% of person names; the model that is
meant to find names has not been measured in our environment yet. It can miss uncommon
names, initials and other scripts, and it comes with no guarantee. `data-protection.md`
has the numbers.

## What support and uptime do we get?

A named person you can reach, with an answer to your questions within one working day as a
draft aim. There is no 24/7 support and no service-level agreement yet: our service-level
targets (for example 99% of closes by the fifth working day) are drafts that no customer
has agreed to. We tell you at once when something is late.

## What does it cost?

No price is decided yet. The pricing model is still the founder's open decision, and the
candidate numbers are estimates, not measurements. Your pilot terms hold the price for
your pilot, and nothing is charged without your written yes.
