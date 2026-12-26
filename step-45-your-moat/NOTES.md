# Step 45: your moat

**Done when:** `moat.md` answers the copycat question from evidence, twenty hard cases run on every push, and a shop's books can stay in QuickBooks without one tool knowing it.

**Status:** the code is built and tested here. The evidence isn't there: no real case, no expert, no customer, no sandbox account.

The book's lessons and Intuit's pages couldn't be opened from here: **not read**. What the adapter knows of their API comes from search results and general knowledge.

## What was done

- **The edge-case suite:** 25 cases, `product/docs/edge-cases.md`. **The step says not to invent cases. These are the AI's drafts for the expert to confirm, and every one says so.** They don't count as the twenty.
- **What our code does with them:** nothing is booked wrongly. In nine it asks the owner where only the accountant can settle it: that is where rules would help.
- **The adapter for QuickBooks Online:** `product/docs/quickbooks.md`. A shop connects it on `/keys`. One setting moves its books. No tool changed.
- **The mirror rule:** we keep no copy. That differs from the step's suggestion, and is in the decision log.
- **Signals from every review:** built in steps 25 and 43. A reviewer's note goes into the experience record with the correction.
- **The integration:** the webhook for a month that waits for a signature, from step 29.
- **Three pages:** `integration-audit.md`, `growth-and-platform-risk.md`, `moat.md`. They say "none" where there is none.

## Tests

- The contract suite runs against `quickbooks-online` too. One test is skipped, with its reason declared: accounts and invoices are made there.
- `test/quickbooks/`: 12, with a lost answer, a refusal, a full queue, old tokens, a change there just before we write, and a whole month from start to signature.
- `test/edge-cases/`: 51.

**All of it against a stand-in that the same AI wrote.** If the AI is wrong about QuickBooks, both sides are wrong together. Only the sandbox can show that.

## What surprised us

- QuickBooks has no way to post several entries at once, all or nothing. So one posting is one journal entry.
- An entry on a customer's account needs that customer's name on the line, or QuickBooks refuses it.
- Reading was harder than writing: a month there holds what others made, in many forms. The journal report gives all of it in one.
- Two jobs that renew the same token at once lock a shop out. A lock on its row stops that.

## Tenant isolation

- Tokens are encrypted and bound to one shop. A copied row can't be opened. One QuickBooks company can't be two shops'.
- The contract suite's cross-tenant test runs against this adapter.
- The webhook tells each shop only of its own months, signed with that address's own secret.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The adapter, our side | 8 | Contract, failures, walls and a whole month |
| The adapter, for real | 2 | Never spoke to QuickBooks |
| The edge cases | 3 | They run, and nobody real stands behind them |
| The moat | 1 | There is none, and the page says so |

## Open, and only the founder can do it

- [ ] Your guess first: the loop, and the platform you would least like to lose. *Write it here*
- [ ] With the expert: at least twenty real cases, made unrecognizable, and the right answer in their words
- [ ] A developer account at Intuit, and the sandbox run in `quickbooks.md`
- [ ] A date to begin Intuit's review, or the reason why not
- [ ] `npm run eval:edge` with a key
- [ ] The pivot limits, and your answer to the rival, in `moat.md`
- [ ] The cut-off rehearsal on staging
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
