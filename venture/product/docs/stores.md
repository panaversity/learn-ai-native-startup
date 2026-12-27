# Every store, its tenant key, and how it is deleted

Listed with my AI (20 Dec 2026) from the code. "Tenant key" is what keeps one company's
data apart; "none" is flagged as a gap with its reason.

## Our stores

| Store | What it holds | Tenant key | How it is deleted |
| --- | --- | --- | --- |
| Neon: `memberships` | who is in which company, with their role | `company_id` (forced RLS) | company deletion |
| Neon: `app_rows` (demo) | demo rows | `company_id` (forced RLS) | company deletion |
| Neon: `usage` | one row per model call: job, model, tokens, cost, review, outcome | `company_id` (forced RLS) | company deletion; 12 months then aggregated |
| Neon: case matters and case records (SSoR) | the matter's shape, claims, decisions, origins, times | `company_id` (forced RLS) | erasure of personal content + an erasure record; the shape and decisions stay |
| Neon: door decisions, intents, evidence (DSoR) | the audit trail of every governed action | `company_id` | kept as long as the books need it; personal content erased |
| Neon: approvals | who approved what, when | `company_id` | as the books |
| Neon: idempotency keys | one key per side effect, with its result | `company_id` | with the books (short: a key older than the retention is useless) |
| Neon: confirmation codes | pending "are you sure?" codes, hashed state | `company_id` + user | expire in 10 minutes; deleted with the company |
| Neon: API keys | key id, company, role, scopes, hash | `company_id` | revocable at once; deleted with the company |
| Neon: connector credentials | a secret-store reference per company and connector | `company_id` | deleted with the company; the secret itself in the secret store |
| Neon: `privacy_placeholders` (step 31) | placeholder -> real value mapping: personal data itself | `company_id` (forced RLS) | retention job per company (the founder's period); company deletion |
| Neon: `search_documents` and `passages` (step 32) | the search index: document titles, passage text, 1,024-dim embeddings | `company_id` (forced RLS) | company deletion |
| Neon: `knowledge_passages` (step 32) | the expert's admitted rules, with document and version | none: shared by every company, read-only to the worker, no customer data | not per company; republished from the KSoR record |
| Neon: `company_skills`, `skill_connection_policies` (step 39) | a company's skill versions and who may connect | `company_id` (forced RLS) | company deletion |
| Neon: `shared_skills` (step 39) | the firm's shared skill versions | none: shared, read-only to the worker | not per company |
| Durable Object: conversation `company:<companyId>:conversation:<id>` | the conversation and its history | the object name | deleted with the conversation or the company |
| Durable Object: coordinator `company:<companyId>:worker` | budget, locks, the stop switch | the object name | deleted with the company |
| Durable Object: screen drafts `org:<orgId>:user:<userId>` | one person's half-finished review | the object name | deleted with the company |
| Workflows `company:<companyId>:close:<yyyy-mm>` | one close's steps and state | the process id | kept with the books; deleted with the company |
| Queues: events | ids and a fixed summary per event | `companyId` in the payload | consumed or expired (the platform's retention) |
| R2: receipts | the receipt files | `org:<companyId>/receipts/` prefix | deleted under the company's prefix |
| Logs (Worker and MCP) | company, tool, correlation id - never contents | `companyId` field | short retention (set at deploy); not individually deletable |
| AI Gateway logs | calls, tokens, cost; prompts only if prompt logging is on | metadata per request | the gateway's retention setting; turn prompt logging off or delete by its retention |

Caches: none in the product today. The rate limiter's counters live in memory for one window.

## Stores outside our control

| Store | What it holds | Why we can't delete it |
| --- | --- | --- |
| The messaging platform (WhatsApp/Meta) | copies of messages under its terms | its own retention; we can delete our side |
| Model providers | prompts and outputs under their terms | their retention; we choose providers that don't train on it and keep prompts minimal |
| Backups and Cloudflare's platform copies | rotated copies | they expire by rotation (the retention period is set at deploy) |

## The gaps to close

- Logs and AI Gateway have no tenant-scoped deletion: set prompt logging off and a short retention at deploy.
- Backups: state their rotation in `deletion.md`.
