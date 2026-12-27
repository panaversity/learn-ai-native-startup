# Step 30: Tenant Walls and Deletion

**Done when (drafted with my AI, confirm it is yours):** `stores.md` lists every store with its tenant key and deletion method, each customer's connectors use only its own credentials (with a test), the cross-tenant suite covers every store and runs in CI, the injected-invoice attack fails with a test, `delete-conversation.ts` and `delete-company.ts` delete with a lineage record and verify each store, case-file personal content is erased with an appended erasure record (never by rewriting history), and `deletion.md` says honestly what can't be deleted.

## What I did (with my AI, 20 Dec 2026)

- `venture/product/docs/stores.md`: every store we control and every store we don't, with what it holds, its tenant key (flagging the ones without a tenant-scoped deletion) and how it is deleted.
- `src/tenant/connectors.ts`: per-company connector credentials by reference (never the secret), resolved only for the assignment's own company; a revoked connection is refused. `src/tenant/receipts.ts`: R2 receipt keys built from the caller's own prefix, so another company's file is never even addressed.
- `src/deletion/deletion.ts`: the generic deletion over stores, a lineage record (removed, remaining, what couldn't be deleted, what is kept and why), verification after each store, and an incomplete record when anything remains. Case-file erasure keeps the shape and the decisions and appends an erasure record.
- `src/casefile/`: `erase` and the store's `eraseContent` (the one deletion mutation; supersede stays the only edit).
- `scripts/delete-company.ts`, `scripts/delete-conversation.ts`: dry runs on the made-up world that print the lineage; `--confirm` needs the deploy adapters.
- `venture/product/docs/deletion.md`: what deletion covers, what it doesn't (the messaging platform, model providers, gateway logs, backups, legally kept records), how a customer asks, and proposed retention periods for me to decide.
- Tests:
  - `test/cross-tenant/isolation.test.ts` (10): two made-up companies across the door and rows, the case file, MCP, screen drafts, usage, events, tasks, confirmations, the public API and R2 receipts, plus the injected-invoice attack (the invoice's text comes back as data; the other company's data never comes back).
  - `test/deletion/deletion.test.ts` (4): delete one company from every store with verification and lineage while the other is untouched; an undeletable store marks the record incomplete; case-file erasure with an erasure record, idempotent, decisions kept; per-company connectors.
- `.github/workflows/ci.yml` runs the suite (cross-tenant included) on every push.

## What is not proven yet

- The suite runs against in-memory stores shaped like their Neon/R2/DO counterparts; the Neon RLS integration test still needs my branch.
- No deployed adapter for deletion yet, so the scripts only dry-run here.

## NEEDS HUMAN (exactly what I must do)

1. ~~Choose the retention periods in `deletion.md` and log them in `venture/docs/decision-log.md` (this is my decision, written before my AI's).~~ **Done (provisional, 2026-12-27):** retention periods recorded in `venture/docs/decision-log.md` and applied in `venture/product/docs/deletion.md` (plus privacy notice / personal-data-flows alignment). Pending review/confirmation by a qualified lawyer and tax adviser; legal/contractual/tax/security-investigation holds must be documented.
2. Build the deploy-time deletion adapters (Neon, R2, Durable Objects) and run the deletion of a made-up company on a Neon branch from staging; keep the lineage output.
3. Make the CI check required for merging to `main` in the fork's settings.
4. Practice questions; commit, tag `step-30-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 9/10.** Strong: the cross-tenant suite covers every store the core has and includes the injected-invoice attack; deletion verifies and admits what remains; erasure keeps history. Below 10: no deployed adapter and the retention periods are not chosen.

## Practice questions

Practice: 11 of 11 (1 B, 2 C D, 3 A, 4 C, 5 B, 6 A, 7 D, 8 C, 9 A, 10 D, 11 D)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 11 of 11).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would build the deploy-time deletion adapters first, because the scripts only dry-run against in-memory stores today. I would run the deletion of a made-up company on a Neon branch from staging and keep the lineage output. I would also choose the retention periods in `deletion.md` myself and log them before building on them, and make the CI check required for merging.

## Reflection

1. I learned how to maintain tenant isolation across every data store, manage customer-specific credentials, and handle secure data deletion using lineage records and erasure proofs.
2. The hardest part was understanding that customer data can exist in many places beyond the main database, such as files, workflows, Durable Objects, and logs. I got past it by following the complete data lineage and testing every store for cross-tenant access.
3. Next, I will independently explore data lifecycle management, automated deletion verification, and continuous cross-tenant security testing.
