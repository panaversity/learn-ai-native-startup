# The First Reference Worker

Written with my AI on 22 Dec 2026. The reference worker is **Ledger Desk's close worker**: the one
worker that shows what the platform produces, end to end, for one shop-month. What follows is the
standard it sets, and what it honestly cannot do yet.

## 1. What it is assembled from

| Layer | What the worker uses | Where it lives |
| --- | --- | --- |
| Runtime | Pi Durable 1.8.0, one Durable Object per conversation, SQLite storage, alarms | `deploy/pi-worker.ts`, `src/worker/pi-runtime.ts` |
| Tools | One registry, defined once for the worker and the MCP connector | `src/tools/registry.ts` |
| DSoR (acts) | The governed door to the books: identity, tenant, authority re-checked, idempotency, a decision before any answer, an intent before any side effect | `src/dsor/door.ts`, `src/dsor/neon-stores.ts` |
| SSoR (tracks) | The append-only case file: matters and records with a server-assigned origin and two times | `src/casefile/` |
| KSoR (knows) | 20 admitted rules, versions recorded in every decision | `venture/ksor/`, `src/worker/ksor.ts` |
| Memory | Neon with pgvector, per company (search) | `src/search/`, `src/learning/` |
| Approval | A signed, expiring link bound to the named reviewer, membership re-checked when deciding | `src/worker/approvals.ts` |
| Roles | One role table read by the API, the tools, the MCP server and the Workflow | `src/core/roles.ts` |
| Evals | The golden set and the two-model report | `venture/toolkit/tiny-worker/` |

## 2. What it can do today

- Take a receipt's **text** and an expense, ask about unclear lines, and post through the door under the signed-in company - with the caller committed as a conversation document, never taken from model input.
- Answer money questions (`ask_books`) with totals computed in code, cited and as-of dated.
- Prepare a close, list open questions, and take an owner's answer.
- Wait for an approval through a signed link, and survive a real process crash and restart without posting twice (proven on workerd).
- Run under forced row-level security as a role with no BYPASSRLS.

## 3. What it cannot do yet

- **It cannot see a receipt image.** The Pi shell accepts a receipt's text; the image logic is in the older core, not re-wired (`step-18` NOTES).
- **Receipts are not stored in R2.** R2 is not enabled on the account, so there is no receipt file behind an entry.
- **It is not deployed with Better Auth.** Staging runs on demo sessions gated by `DEMO_MODE`; the Better Auth Worker is tested on Neon but not deployed (`step-20`).
- **Its accuracy is not chargeable yet.** On the dev set the economy model scored 7 of 15 and the frontier 5 of 15; held-out 2 of 5 both. The quality bar (zero wrong codes in the customer's books) is far away.
- **The review it promises has no committed accountant**, and the review's 30 minutes and $10/h are guesses.
- **The step 23 review found that `approve_close` returns the sealed state to the model**, which could in principle complete its own confirmation. Treat "the model never approves" as the design, not as a proven property, until that is closed.
- **The model is not independent of the records**: the same worker both asks and posts; the door, not the worker, is the authority.

## 4. Why this is the reference

It is the only worker with every layer real at once - runtime, tools, door, case file, rules,
approval, roles, tests - and it is the one a customer would touch. Every later worker (the internal
operations worker, the GTM report worker, the sandbox) is a copy of a part of it, and none is more
mature.

## 5. What would make it a full reference

A measured close on a real shop-month, a committed accountant's review, a deployed Better Auth
door, R2 receipts, a chargeable accuracy, and the approval-confirmation finding closed with a test.
Until then it is a reference of the platform's shape, not of its quality.
