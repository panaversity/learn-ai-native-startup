# Personal data flows

Draft, 20 Dec 2026. Every flow in which customer text leaves our control or is kept
longer than the job needs. The **action** column is the founder's: fill each row with
**pass**, **mask**, **mask and restore**, **route** or **refuse**, and one line on why.

The flows are read from `venture/product/` and `docs/stores.md`. "Needs it?" asks
whether the destination actually needs the personal part to do its job.

| # | Flow | Where the text goes | Personal data it can carry | Needs it? | Action (founder) |
| --- | --- | --- | --- | --- | --- |
| 1 | `worker.categorize.model-request` | The model provider, through Pi (Gemini today) | Owner messages, receipt text, bank lines: payee names, phones, account numbers | The work, not the identifiers: a category needs "salary", not the account number | **mask and restore** - Mask names, phone numbers, account numbers and other direct identifiers before sending to the model. Restore references only inside our trusted application boundary. |
| 2 | `worker.answer.model-request` (`ask_books`) | The model provider | The owner's question and the entries it names | Financial data yes; a person's phone or account number no | **mask and restore** - Customer questions and transaction entries may contain personal or financial information. Send only the minimum necessary masked context and restore references internally. |
| 3 | `close.workflow.model-request` | The model provider | Month's transactions, questions and answers | The amounts and categories; rarely the identifiers | **mask and restore** - Monthly transactions, questions and answers can contain sensitive financial information. Minimize and pseudonymize data before model processing; restore only within the trusted application. |
| 4 | `mcp.connector.request` | Claude / ChatGPT (the host) | What the customer types, plus tool arguments | The host already has what the user typed | **route** - Route requests only through approved MCP tools with authentication, tenant isolation, input validation and least-privilege permissions. The external host may already receive user-typed content, so disclose this processing and avoid unnecessary sensitive inputs. |
| 5 | `mcp.connector.response` | Claude / ChatGPT | Tool results: records, close status, questions | The records the user asked for, filtered by role | **mask** - Minimize tool results and mask unnecessary personal identifiers before returning data to Claude/ChatGPT. Return only the records and fields needed for the user's task. |
| 6 | `worker.logs` | Cloudflare Workers logs | Today the app logs nothing (grep: no console calls); platform metadata (URL, status, timing) | No content is needed | **pass** - No customer content is currently logged. Keep logs limited to operational metadata, request IDs and safe error information. Never log secrets or raw financial records. |
| 7 | `otel.traces` | Cloudflare tracing (when enabled) | Model call metadata; prompts only if recorded | Not yet enabled; prompts are not needed | **mask** - Traces should contain operational metadata only. Disable prompt, response and sensitive attribute capture; verify exporters and trace configuration before enabling. |
| 8 | `ai-gateway.logs` | Cloudflare AI Gateway (when routed) | Request and response bodies by default | Logs can be disabled or redacted; needed? | **refuse** - Do not permit request or response body logging containing customer financial information. If body logging cannot be disabled and verified, do not route sensitive model requests through AI Gateway. |
| 9 | `messaging.whatsapp.webhook` | Meta (the channel) | The message, phone number, media | Meta already has it: it is the channel | **route** - Route inbound messages through an authenticated, validated webhook with tenant verification, minimal processing and restricted access. Do not forward raw message content or media to AI without appropriate safeguards. |
| 10 | `messaging.whatsapp.reply` | Meta | Our reply text | Only what the reply needs | **mask** - Replies should contain only information necessary to answer the user. Avoid exposing full account numbers, unnecessary personal details or sensitive financial records in messages. |
| 11 | `storage.r2.receipts` | R2, `company:<companyId>:receipts:<sha256>` | Receipt images (may show names, cards, phones) | Kept as evidence for the close; the model needs the totals, not the card number | **route** - Store original receipts only in restricted, tenant-scoped storage with encryption, access controls, retention rules and deletion support. Mask sensitive card/account details before sending receipt content to AI. |
| 12 | `storage.neon.case-file` | Neon, per company under forced RLS | Matters and records: text of episodes, claims, decisions | Yes, it is the customer's own record | **pass** - This is an internal system of record. Retain necessary customer records under tenant-level access controls, RLS, encryption, auditability and the approved retention schedule. |
| 13 | `storage.neon.door-records` | Neon, per company under forced RLS | Decisions, intents, evidence, idempotency, approval marks | Yes, it is the governed record | **pass** - Preserve necessary decisions, intents and evidence for accountability. Enforce tenant isolation, restricted access, audit trails and documented retention rules. |
| 14 | `storage.neon.placeholder-mapping` | Neon, per company under forced RLS | Placeholder -> real value (this step) | Only until the restoring code has run; retention decision below | **pass** - This mapping contains sensitive personal data needed for controlled restoration. Keep it internal, encrypted, tenant-scoped and inaccessible to external model providers. |
| 15 | `storage.neon.usage` | Neon, per company under forced RLS | Worker/activity, model, tokens, cost, review minutes, job id - no content | Yes for billing and improvement; no content | **pass** - Usage metadata contains no transaction content. Keep only necessary identifiers, cost and token information, with access restrictions and retention limits. |
| 16 | `approval.link` | The reviewer's inbox / the signed URL | Company, person and intent ids in a signed token | The ids, not customer text | **route** - Route approval links only to authorized reviewers. Use short-lived, single-use signed tokens, minimal identifiers, server-side authorization and revocation support. |
| 17 | `eval.tool-selection` | The repo | Twenty requests written by us | No personal data (checked) | **pass** - These are internally authored test requests. Keep them free of real customer information and secrets. |
| 18 | `eval.privacy-corpus` | The repo | 100 synthetic texts, made-up people only | No real personal data | **pass** - The corpus is synthetic only. Maintain that boundary and prevent real customer records from entering the evaluation dataset. |
| 19 | `search.index` (step 32, not built) | Neon pgvector | Passages of documents | Not yet; decide when it exists | **refuse** - Do not build or populate a customer-data search index until tenant isolation, access controls, deletion propagation, embedding-provider privacy and retention behavior are designed and tested. |
| 20 | `worker.memory` (step 43, not built) | Neon pgvector | Lessons and their provenance | Not yet; decide when it exists | **refuse** - Do not introduce persistent customer memory until purpose limitation, tenant isolation, user consent, retention, deletion and access controls are implemented and verified. |

## Retention of the placeholder mapping (founder's decision)

The mapping is personal data itself. It is kept no longer than the flows that
restore from it need it.

> **Retention (provisional founder decision, 2026-12-27; pending lawyer/tax review):** keep placeholder mappings only until the restoring flow has completed and no longer needs them, and no longer than 30 days after the related job/conversation is closed. On account deletion or contract termination, delete mappings within 30 days (backups purged within 35 days). If a legal/tax/accounting/security-investigation hold applies, retain only the minimum required records until the hold is lifted and document the hold.

## The two hardest choices (founder's, recorded in the decision log)

1. **`mcp.connector.response` (mask, not pass):** returning useful bookkeeping results to an external AI host can expose sensitive customer information. The default is minimum necessary fields with personal identifiers masked.
2. **`storage.neon.placeholder-mapping` (pass, but internal-only):** this is the sensitive mapping needed to restore pseudonymized data. It must remain inside our trusted application boundary, with encryption, strict tenant isolation and limited access.

## What is verified today

- The placeholder table has the company as tenant key, forced row-level security,
  a per-company retention purge and company deletion, with tests
  (`test/privacy/privacy.test.ts`).
- The mapping is not yet added to `scripts/delete-company.ts` / `delete-conversation.ts`
  (see the tracker row for step 31).
