# Architecture

**Version 1, 2026-12-22.** The step asks the founder to sketch this first. The founder left it to the AI, so this is the academy's reference design filled in for CloseBook. "Slice" means built in the MVP.

**The first slice, 2026-12-28.** The founder made the first offer smaller: missing bills only. It uses the parts below, and leaves the rest built and waiting.

| Layer | What missing bills uses |
| --- | --- |
| Channels | WhatsApp for photos, the daily message and reminders. Our own pages: for the bank file, and **the accountant's list, the founder's addition** |
| 1. Faces | The AI Worker, for the owner. The MCP server is built, and is offered to shops later (the founder's choice) |
| 2. Core | The matching code and `ask_owner`. New: the daily message, a payment noted without a bill, and the list |
| 3. Trust | All of it |
| 4. Data | Neon, and R2 for the photos |

- **KSoR:** the matching rules, 1 to 7. Nothing on categories or closing.
- **SSoR:** per payment, what the bank showed, what the owner said, what was asked, and what is open. The owner's word is `reported`, a bank line `observed`.
- **DSoR:** bring records in, attach a document, list transactions. It posts nothing in the books. The accountant's own system could replace the adapter later.

```text
 Claude, ChatGPT                    WhatsApp, signed links, email
        |                                      |
========|================ ours from here ======|==================
        v                                      v
 Face 2: MCP server                   Face 1: AI Worker (Pi Durable)
        |                                      |
        +-------------------+------------------+
                            v
     Trust: who is asking, for which company, in which role
                            v
     Core: one tool layer, role contract, monthly close Workflow
          |                 |                    |
      KSoR: rules     SSoR: case file      DSoR: governed door
      (knows)         (tracks)             (acts)
                                                 |
                                native-neon | quickbooks-online | later: Xero
```

## The four layers

| Layer | Part | When | Step |
| --- | --- | --- | --- |
| Channels | Signed approval links | Slice | 18, 20 |
| Channels | WhatsApp | Slice | 20 |
| Channels | Claude and ChatGPT | Slice | 21, 22 |
| Channels | Other AI apps, a listing in their directories | Later | 34, 40 |
| 1. Faces | AI Worker: one Durable Object per conversation | Slice | 18 |
| 1. Faces | MCP server, the review screen (`docs/screens.md`), tasks, events and confirmations (`docs/long-work.md`) | Slice | 21, 22, 23 |
| 1. Faces | Generated dashboards, skills over MCP | Later | 38, 39 |
| 2. Core | One tool layer, role contract, the close as a Workflow | Slice | 18, 19 |
| 2. Core | The three records, below | Slice | 8, 18, 19 |
| 2. Core | Search by meaning, paid check | Later | 32, 37 |
| 3. Trust | Sign-in, companies, roles, tenant module, forced row-level security | Slice | 20 |
| 3. Trust | Security review | Slice | 24 |
| Channels | Our own pages: records in, an expense taken back, feedback | Slice | 26 |
| 3. Trust | Usage rows, one ID per job, the weekly report (`docs/usage.md`) | Slice | 25 |
| 3. Trust | Cross-tenant suite in CI (`docs/stores.md`), deletion with proof (`docs/deletion.md`) | Slice | 30 |
| 3. Trust | Full audit log, enterprise sign-in | Later | 33, 47 |
| 4. Data | Neon, Durable Objects, Workflows, Queues, R2 for receipts | Slice | 18, 19 |
| 2. Core | Workers with contracts, the model registry, the budget (`docs/platform.md`) | Slice | 29 |
| Channels | Public API with keys, webhooks, for a shop's own software | Slice | 29 |
| 4. Data | AI Gateway | Built, not tried on a real account | 29 |
| 4. Data | Stripe | Later | 37 |

Until step 20 there is one fixed test company and made-up data. No real shop's data enters before the step 24 review.

## The book's six layers

| Layer | Verb | In CloseBook |
| --- | --- | --- |
| Channels | connect | WhatsApp, signed links, Claude, ChatGPT |
| Runtime | executes | The worker on Pi Durable, the MCP server, and the `MonthlyClose` Workflow |
| Memory | remembers | An owner's preferences, such as language and best time to ask. It never decides |
| KSoR | knows | The expert's approved rules, in `venture/ksor/` |
| SSoR | tracks | One case file per shop per month |
| DSoR | acts | The door to the shop's books |

## The three records

**KSoR, the rules.** The slice needs the rules behind matching (1 to 7), business or personal (8 to 14) and closing (15 to 20). **All twenty were approved on 2026-12-28.** They are text a person or a search reads; none sets a limit or a category in code yet. The worker loads only what `ksor build` admitted. With no approved rule for a line, it sends the line to a person.

**SSoR, the case file.** For one shop's month: what arrived, what was asked and answered, what we believe and why, each decision with the rule versions it used, and what is still open. Each record has an origin that the server sets (observed, confirmed, reported or inferred) and two times. Corrections are new records. A case file never gives permission to act.

**DSoR, the door.** One port, `LedgerPort`, in `src/dsor/`. For books in QuickBooks (step 45), their records are the truth and are read live. We keep no copy, so nothing goes stale: `docs/quickbooks.md`.

- **Operations:** bring a shop's records in, take an expense back, list accounts, list transactions, post entries, attach a document, close a period
- **Checks, in order:** who is asking; which company; role, read fresh from the database; permission, denied unless given; the idempotency key; the current state; the rules; the decision recorded, refusals too; a record of intent; then the action
- **Adapters:** `native-neon` for the slice and `fake` for tests. QuickBooks Online or Xero could come in step 45
- **Unknown results** are reported as unknown and looked up by key, never retried blindly

## Where the data lives

| Data | Held by | Whose account |
| --- | --- | --- |
| Books, companies, roles, approvals, case files | Neon | Ours |
| Conversations, and what the worker is doing | Durable Objects | Ours |
| Receipts | R2, under the company's key | Ours |
| Text sent to a model | The model provider, on its terms | Theirs. Send only what the task needs |
| Chats inside Claude, ChatGPT or WhatsApp | That app | Theirs. No record exists only there |

## Weak points

- One founder, with ten hours a week, has to look after all of this.
- Pi Durable is experimental, and its stored data can't move back a version.
- WhatsApp needs business verification from Meta, which takes time. Signed links work without it.
- The first slice depends on WhatsApp. Without Meta's verification, the founder sends the messages by hand.
