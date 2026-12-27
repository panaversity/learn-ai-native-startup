# Architecture: Ledger Desk

Draft completed with my AI (19 Dec 2026); the founder's sketch applied 20 Dec 2026 for the chosen slice: **one outlet, one monthly close**. The sketch is the founder's shape: one core, two faces, three records, four layers.

## The four layers (what we own)

```
Channels   Claude  ChatGPT (MCP, read-only in the MVP)  secure web app  signed links
           WhatsApp  email  API  schedules              [later: 20, 21, 29]
───────────────────────── ownership line ─────────────────────────
Face 1  the worker: conversations, approvals, Workflow hand-off      [slice]
Face 2  the MCP server: the same core tools, read-only in the MVP     [slice]
Core    role contract · one tool registry · tenant module · KSoR rules
        SSoR case files · DSoR door + adapters · ask_books · money    [slice]
Trust   session → caller · forced RLS · audit/decisions · evidence   [slice]
Data    Neon (records) · R2 (receipts) · Durable Objects · Workflows  [slice: Neon; later: DO/Workflows/R2]
```

## Mapping onto the book's six layers

| Book layer | Verb | In Ledger Desk | Slice or later (step) |
| --- | --- | --- | --- |
| Channels | connect | Claude and ChatGPT (MCP connector, read-only in the MVP), the secure web app and signed links; WhatsApp, email, the API and schedules later | Web app + signed links + read-only MCP: slice (17, 21); WhatsApp (20); email, API, schedules (29) |
| Runtime | executes | The worker conversation (one Durable Object per conversation) and the MonthlyClose Workflow | Slice in code (18, 19); real Durable Objects and Workflows at deploy |
| Memory | remembers, never decides | Conversation state and case-file summaries; it never authorizes | Slice (18, 19) |
| KSoR | knows | `venture/ksor/` - the expert's rules with document and version | Slice: 20 admitted; 7 verified against a primary source, 13 not yet verified, 0 expert-reviewed |
| SSoR | tracks | One append-only case file per shop-month: records, questions, matches, review and approvals | Slice (19) |
| DSoR | acts | The door to the customer's own books: identity, authority re-checked, rules, approval, idempotency, decision, intent, port, evidence; adapters `fake` and `native-neon` | Slice (18); a QuickBooks/Xero adapter later (45) |

## The three records, named

Formula: **KSoR knows · SSoR tracks · DSoR acts.**

- **KSoR - Knowledge System of Record:** the expert-approved accounting rules and their versions, in `venture/ksor/`. These states are kept apart, and admission is not approval:
  - **Admitted:** 20 rules (the `ksor build` of 20 Dec 2026 admits all 20).
  - **Verified against a primary source:** 7 rules (01, 04, 06, 07, 09, 10, 18).
  - **Expert-reviewed:** 0 rules.
  - **Founder-approved as working policy:** 20, recorded by `human:founder` under the AI-expert route (a governance act, not a verification).
  - **Approved for worker use in customer production:** 0, until a qualified person signs.
  - **Not yet verified:** 13 rules (02, 03, 05, 08, 11, 12, 13, 14, 15, 16, 17, 19, 20).

  > Admission into KSoR does not mean a rule is verified, expert-reviewed, or approved for worker use. The worker may use only rules with explicit expert approval and a recorded version. Unverified or unapproved rules must trigger escalation rather than autonomous accounting decisions.

  The 7 source-verified rules are enough to build and test, not to stand behind a customer's work.
- **SSoR - State System of Record:** one append-only case file per shop-month (`matter`), holding episodes, claims and decisions, and also the close state, the questions, the matches, the review and the approvals. Each record has an origin the server assigns and two times; corrections supersede; a decision is recorded before the action with the KSoR versions relied on.
- **DSoR - Data System of Record:** the governed door to the customer's own books (accounts, transactions, entries, documents, periods): the port `LedgerPort`, the pipeline in `src/dsor/door.ts`, and adapters `fake` (tests) and `native-neon` (our own records). A customer on QuickBooks or Xero later gets another adapter behind the same port (step 45), chosen per company from its settings. Approvals are not stored here; they are in the SSoR. The MCP connector in the MVP is strictly read-only:
  - **MVP read operations** (the only ones exposed on MCP): list accounts, list transactions, read the close status, list open questions.
  - **MVP operations in the core, used by the standalone worker after the owner's approval - never exposed on MCP**: post entries with an idempotency key, attach a document, close a period.
  - **Future operations:** a write adapter for a customer system (QuickBooks/Xero) if evidence asks for it; MCP write tools only if the evidence rule passes.
  - **Explicitly prohibited in the MVP:** on MCP, posting, payment, deletion or modification of any record.

## The founder's slice boundaries (non-negotiable)

1. **No guessing:** an unclear transaction gets a clarification question to the owner.
2. **No silent posting:** no final posting before owner approval.
3. **No unapproved rules:** only approved KSoR versions are used.
4. **No cross-company access:** tenant isolation is enforced on every data access.
5. **No missing audit trail:** important actions and approvals are traceable.

## Rules that hold in every session

- No tool, route or prompt takes a company or user ID. The tenant module sets it.
- No tool touches the customer's records except through the door's port.
- No side effect without a saved idempotency key, and an approval where a rule demands one.
- No draft KSoR rule reaches the worker.
- Memory points; it never decides.
- Hiding a button is not security: permissions are enforced in the database and the server-side tools.

## Where the data lives

| Data | Location |
| --- | --- |
| Company, users, outlets, transactions | Neon PostgreSQL |
| KSoR approved rules | `venture/ksor/`, versioned |
| SSoR case files, close state and approvals | Neon |
| DSoR decisions and audit records | Neon, append-only |
| Original receipts and statements | Private object storage: **R2** (chosen default; implementation and access controls still to be validated) |
| Long-running monthly close | Cloudflare Workflows |
| Short-lived conversation state | Durable Objects |
| Customer accounting and bank data | The customer's own system; only authorized copies or imports |

## Open questions

- Which read-only tools the MCP connector exposes in the MVP.
- The accountant sign-off format and its place in the review contract.
- The customer accounting systems to support after `native-neon`.
- Written customer permission and data-handling agreement before real records are used.

## What is later, and where it is built

- Real Durable Objects, Workflows, Queues, R2 and Better Auth on Cloudflare (deploy; NEEDS HUMAN).
- WhatsApp, email, the API and schedules (20, 29).
- MCP Apps screens and long work in the chat (22, 23), generative UI (38), skills over MCP (39).
- A second DSoR adapter for QuickBooks/Xero (45), pgvector search (32), the privacy filter (31).
