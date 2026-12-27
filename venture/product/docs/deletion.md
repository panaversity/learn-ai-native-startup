# Deletion: what it covers, and where the guarantee stops

Drafted with my AI (20 Dec 2026). The logic is `src/deletion/deletion.ts`, run by
`scripts/delete-company.ts` and `scripts/delete-conversation.ts`; every store is listed in
`stores.md`.

## How a customer asks

1. The customer writes to us (the address in the privacy notice) and says what to delete: one
   conversation, or the company.
2. We confirm who is asking (the owner, or a person the owner names).
3. We run the script against production, with `--confirm`, and we keep its lineage record.
4. We send the customer the record: what was deleted from where, what was verified, and what we
   could not delete and why.

## What deletion covers

- Every store in `stores.md` that we control: Neon rows, Durable Objects, Workflows, R2 files,
  queues, API keys, connector references (and the secrets they point to), phone links.
- Append-only records (the case files and the door's records) are **erased, not rewritten**: the
  personal content is replaced with a marker, an erasure record is appended saying what went,
  when and at whose request, and the matter's shape, its decisions and their ids stay.
- Verification: after deleting, each store is counted again, and the record is marked
  **incomplete** if anything remains (it is never reported as a clean deletion).

## What deletion does not cover (honestly)

- The messaging platform's copies of messages (Meta's retention, under its terms).
- The model providers' records of prompts and outputs (their retention; we pick providers that
  don't train on customer data and send only what a job needs).
- AI Gateway logs: kept by the gateway's retention setting (prompt logging is off at deploy).
- Backups and platform copies: they expire by rotation (the rotation period is set at deploy and
  written here before the first pilot).
- Records a law or contract requires us to keep: the books and the audit trail for the period
  the law sets, with their personal content erased.

## How long we keep things (proposed: I decide, in the decision log)

| Record | Kept after the customer leaves | Why |
| --- | --- | --- |
| Books, entries, decisions, evidence | 7 years (proposal) | bookkeeping and tax rules; my accountant confirms |
| Receipts | until deletion (proposal: 7 years with the books) | evidence for the entries |
| Conversations and drafts | 30 days (proposal) | support and disputes, then gone |
| Usage rows | 12 months, then aggregated without identity | measuring |
| Logs and gateway logs | the platform's shortest setting | never needed for the books |
| API keys, connector refs | deleted at once | no reason to keep |

## What is not built yet

The deploy-time adapters for Neon, R2 and the Durable Objects (`scripts` currently run on the
made-up in-memory world with `--dry-run`), and the retention periods above are proposals until I
choose them.
