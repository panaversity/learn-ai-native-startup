# Personal data flows

Draft, 20 Dec 2026. Every flow in which customer text leaves our control or is kept
longer than the job needs. The **action** column is the founder's: fill each row with
**pass**, **mask**, **mask and restore**, **route** or **refuse**, and one line on why.

The flows are read from `venture/product/` and `docs/stores.md`. "Needs it?" asks
whether the destination actually needs the personal part to do its job.

| # | Flow | Where the text goes | Personal data it can carry | Needs it? | Action (founder) |
| --- | --- | --- | --- | --- | --- |
| 1 | `worker.categorize.model-request` | The model provider, through Pi (Gemini today) | Owner messages, receipt text, bank lines: payee names, phones, account numbers | The work, not the identifiers: a category needs "salary", not the account number | |
| 2 | `worker.answer.model-request` (`ask_books`) | The model provider | The owner's question and the entries it names | Financial data yes; a person's phone or account number no | |
| 3 | `close.workflow.model-request` | The model provider | Month's transactions, questions and answers | The amounts and categories; rarely the identifiers | |
| 4 | `mcp.connector.request` | Claude / ChatGPT (the host) | What the customer types, plus tool arguments | The host already has what the user typed | |
| 5 | `mcp.connector.response` | Claude / ChatGPT | Tool results: records, close status, questions | The records the user asked for, filtered by role | |
| 6 | `worker.logs` | Cloudflare Workers logs | Today the app logs nothing (grep: no console calls); platform metadata (URL, status, timing) | No content is needed | |
| 7 | `otel.traces` | Cloudflare tracing (when enabled) | Model call metadata; prompts only if recorded | Not yet enabled; prompts are not needed | |
| 8 | `ai-gateway.logs` | Cloudflare AI Gateway (when routed) | Request and response bodies by default | Logs can be disabled or redacted; needed? | |
| 9 | `messaging.whatsapp.webhook` | Meta (the channel) | The message, phone number, media | Meta already has it: it is the channel | |
| 10 | `messaging.whatsapp.reply` | Meta | Our reply text | Only what the reply needs | |
| 11 | `storage.r2.receipts` | R2, `company:<companyId>:receipts:<sha256>` | Receipt images (may show names, cards, phones) | Kept as evidence for the close; the model needs the totals, not the card number | |
| 12 | `storage.neon.case-file` | Neon, per company under forced RLS | Matters and records: text of episodes, claims, decisions | Yes, it is the customer's own record | |
| 13 | `storage.neon.door-records` | Neon, per company under forced RLS | Decisions, intents, evidence, idempotency, approval marks | Yes, it is the governed record | |
| 14 | `storage.neon.placeholder-mapping` | Neon, per company under forced RLS | Placeholder -> real value (this step) | Only until the restoring code has run; retention decision below | |
| 15 | `storage.neon.usage` | Neon, per company under forced RLS | Worker/activity, model, tokens, cost, review minutes, job id - no content | Yes for billing and improvement; no content | |
| 16 | `approval.link` | The reviewer's inbox / the signed URL | Company, person and intent ids in a signed token | The ids, not customer text | |
| 17 | `eval.tool-selection` | The repo | Twenty requests written by us | No personal data (checked) | |
| 18 | `eval.privacy-corpus` | The repo | 100 synthetic texts, made-up people only | No real personal data | |
| 19 | `search.index` (step 32, not built) | Neon pgvector | Passages of documents | Not yet; decide when it exists | |
| 20 | `worker.memory` (step 43, not built) | Neon pgvector | Lessons and their provenance | Not yet; decide when it exists | |

## Retention of the placeholder mapping (founder's decision)

The mapping is personal data itself. It is kept no longer than the flows that
restore from it need it.

> Retention: _(the founder writes it here, with the reason)_

## The two hardest choices (founder's, recorded in the decision log)

1. _(founder)_
2. _(founder)_

## What is verified today

- The placeholder table has the company as tenant key, forced row-level security,
  a per-company retention purge and company deletion, with tests
  (`test/privacy/privacy.test.ts`).
- The mapping is not yet added to `scripts/delete-company.ts` / `delete-conversation.ts`
  (see the tracker row for step 31).
