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

## How long we keep things (provisional founder decision, 2026-12-27)

**Status:** provisional founder decision, pending review and confirmation by a qualified lawyer and tax adviser. This is not legal advice. If a legal, regulatory, tax, accounting, contractual, or security-investigation hold applies, the affected records are kept until that hold is lifted (and only the minimum required records are held).

| Record / category | Retention period | Why / notes |
| --- | --- | --- |
| Active account data (case file, books, receipts, company records) | Retain until account deletion or contract termination | Needed to provide the service while the account is active. |
| Deletion requests (company/conversation data we control) | Complete within 30 days of a verified request | Founder commitment for the pilot; deletion is verified per store and recorded in a lineage record. |
| Backups / platform copies containing deleted data | Purge deleted data within 35 days | Allows backup rotation to expire; provider backup schedules must be confirmed before real customer data arrives. |
| Audit and operational logs | 180 days | Troubleshooting and operations. |
| Security/audit events needed for an investigation | Up to 1 year when needed for an investigation | Exception for active security/fraud/incident investigations; keep minimum necessary and document the hold. |
| Invoices, payment, and tax/accounting records | 7 years | Subject to applicable legal and accounting requirements; accountant/lawyer confirms exact scope. |
| Usage rows | 12 months, then aggregated without identity (or deleted earlier if not needed) | Measurement/cost tracking; no content. |
| API keys, connector refs, access grants | Deleted at once on revocation/deletion (or within the 30-day deletion window) | No reason to keep after access ends. |

**Legal holds / exceptions:** any record subject to a legal, tax, accounting, contractual, dispute, or security-investigation hold is retained until the hold ends. The hold reason, scope, and end date must be documented. Personal content not required by the hold is still erased where possible.

## What is not built yet

The deploy-time adapters for Neon, R2 and the Durable Objects (`scripts` currently run on the
made-up in-memory world with `--dry-run`). Retention periods are decided provisionally above but
provider backup/log retention settings and legal/tax confirmation are still required before real
customer data arrives.
