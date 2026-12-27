# Where your data lives, how long it is kept and how it is deleted

This page is for owners, their accountants and anyone on their IT side who asks the
practical questions: which systems hold our books, for how long, and what happens when we
leave. It is checked against `docs/stores.md`, `docs/deletion.md`,
`src/deletion/deletion.ts` and `src/deletion/neon-targets.ts`.

## The short version

Your company's records sit in our Neon Postgres database, separated by company and
protected by forced row-level security. Receipts sit in Cloudflare R2 under your company's
own prefix. Conversations and review drafts sit in Durable Objects, and a month's close
runs as a Cloudflare Workflow. You can ask us to delete your company's data; we run the
deletion, verify it, and send you a record of what was deleted and what remained.

## Where each thing lives

| What | Where | Kept apart by |
| --- | --- | --- |
| Memberships, books, case files, door records, approvals, usage, API keys, placeholder mappings, search index, company skills | Neon Postgres | `company_id` with forced row-level security |
| Receipt files | Cloudflare R2 | your company's own key prefix (`org:<companyId>/receipts/`) |
| A conversation and its history | Durable Object named `company:<companyId>:conversation:<id>` | the object name |
| The company's coordinator (budget, stop switch) | Durable Object named `company:<companyId>:worker` | the object name |
| A person's half-finished review | Durable Object named `org:<orgId>:user:<userId>` | the object name |
| One month's close process | Workflow `company:<companyId>:close:<yyyy-mm>` | the process id |
| Queued events | Cloudflare Queues | `companyId` in the payload |
| Logs | Cloudflare | company and tool ids, never contents |

## How separation works

Every database access runs in a short transaction that first sets the company (`app.company_id`)
for that transaction. The tables have forced row-level security, so the database itself
refuses another company's rows - even if the application asked for them by mistake. The
company always comes from the signed-in person or the API key, never from a message, a
document or the model. A cross-tenant test suite tries two companies against each other in
every store and must keep passing.

## How long we keep things (proposed)

These periods are **proposals**; the founder decides them and they are not final:

| Record | Kept after the customer leaves | Why |
| --- | --- | --- |
| Books, entries, decisions, evidence | 7 years (proposal) | bookkeeping and tax rules; an accountant confirms |
| Receipts | Until deletion (proposal: 7 years with the books) | Evidence for the entries |
| Conversations and drafts | 30 days (proposal) | Support and disputes, then gone |
| Usage rows (no content) | 12 months, then aggregated without identity | Measuring |
| Logs and AI gateway logs | The platform's shortest setting | Never needed for the books |
| API keys, connector references | Deleted at once | No reason to keep |

A retention job deletes expired data per company, and it skips any class whose period is
still a proposal - nothing is deleted under an undecided period.

## How to ask for a copy (export)

There is no self-serve export button in the product yet. An export is a written request,
handled like a deletion request: you write to us, we confirm who is asking, and we prepare
a copy of your company's records from the stores listed above. Your books are yours: a
request never takes away your own copies in your accounting system.

## How to ask for deletion

1. Write to us and say what to delete: one conversation, or the whole company.
2. We confirm who is asking - the owner, or a person the owner names.
3. We run the deletion against production with an explicit confirmation, and keep its
   record.
4. We send you the record: what was deleted from which store, what was verified, and what
   we could not delete and why.

## What deletion covers

Every store we control: database rows, Durable Objects, Workflows, R2 files, queues, API
keys, connector references and the secrets they point to, and phone links.

Append-only records (case files and door records) are **erased, not rewritten**: the
personal content is replaced with a marker, an erasure record is appended saying what
went, when and at whose request, and the matter's shape, decisions and ids stay. The
verification counts each store again and marks the record **incomplete** if anything
remains - it is never reported as a clean deletion.

## What deletion cannot cover (honestly)

- Copies in the messaging platform (for example WhatsApp/Meta), under its terms.
- Model providers' records of prompts and outputs, under their retention. We choose
  providers that do not train on customer data and send only what a job needs.
- AI gateway logs, kept by the gateway's retention setting (prompt logging is off at
  deploy).
- Backups and platform copies, which expire by rotation - the period is set at deploy and
  written in the deletion document before the first pilot.
- Records a law or contract requires us to keep: the books and audit trail for the period
  the law sets, with their personal content erased.

## What is not built yet

- The deploy-time adapters for Neon, R2 and Durable Objects: the deletion scripts currently
  run on the in-memory test world with `--dry-run`.
- The retention periods above are proposals until the founder chooses them.
- The backup rotation period must be stated before the first pilot.
- The placeholder mapping is not yet in the deletion scripts (it has its own purge and
  company deletion, with tests).
