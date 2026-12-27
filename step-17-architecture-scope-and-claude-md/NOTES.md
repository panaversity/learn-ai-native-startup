# Step 17: Architecture, Scope and CLAUDE.md

**Done when (drafted with my AI, confirm it is yours):** `venture/product/CLAUDE.md` records the architecture with reasons; `docs/architecture.md` maps the product onto the four layers and the book's six, with each part marked slice or later; `venture/docs/scope.md` has the evidence rule and one refused feature; `spec.md` has at least eight failure cases; `data-permission.md` lists the data and the permission request.

## What I did (with my AI)

**19 Dec 2026**

- `venture/product/CLAUDE.md` grown: one core with two faces, the dependencies to avoid, the trade-offs, the commands, the "never" list, and each decision's one-line reason.
- `venture/product/docs/architecture.md`: the four layers, the mapping onto the book's six (channels, runtime, memory, KSoR, SSoR, DSoR) with slice/later and the step that builds each, and the three records named.
- `venture/docs/scope.md`: what the MVP does, eight things it does not (each with why), the evidence rule, and one feature refused today (voice notes) with the reason.
- `venture/product/spec.md`: the job, the two conversations, the tools, approvals, outputs, and **eleven failure cases** with the test that covers each. Drafted with my AI; the founder owns it and the expert checks the rules.
- `venture/product/docs/sessions/template.md` and `log.md`; `venture/docs/data-permission.md` with the permission request and a redacted-reply space (no customer name).

**20 Dec 2026**

- Chose the slice: Candidate 1, "One Outlet, One Monthly Close" (decision-log row 20 Dec).
- Added the slice to `CLAUDE.md` and the record definitions to `architecture.md` (KSoR knows, SSoR tracks, DSoR acts; approvals in the SSoR, not the DSoR).
- Kept the KSoR states apart: 20 admitted, 7 verified against a primary source, 0 expert-reviewed, 20 founder-approved as working policy, **0 approved for customer production use**, 13 not yet verified.
- Founder decision: the MCP connector is read-only in the MVP (no posting, payment, deletion or modification); `scope.md` and `architecture.md` updated.

## The three candidate slices (mine, 20 Dec 2026)

**Candidate 1 - Monthly Bookkeeping Close.** Customer: an independent retail shop owner with 1-3 outlets in Pakistan. Paid outcome: categorized, bank-matched, accountant-reviewed records each month that the owner can approve. Scope: one outlet, one month; collect sales and expense records; categorize; match the bank; ask the owner about unclear entries; prepare the monthly summary and review package; accountant review and owner approval. Out: tax return filing, payroll, inventory management, supplier payments, posting without approval.

**Candidate 2 - Bank Reconciliation & Missing Records.** Customer: an independent owner keeping Excel, paper receipts and bank statements. Paid outcome: each month's differences between bank transactions and business records, with a list of missing information. Scope: one bank statement; match against sales and expenses; identify missing receipts; flag unmatched; ask the owner; a reconciliation report. Out: complete bookkeeping, tax filing, payroll, payments, forecasting.

**Candidate 3 - Multi-Outlet Monthly Reporting.** Customer: a 2-3 outlet owner who finds separate records hard to combine. Paid outcome: a per-outlet monthly summary and a combined overview. Scope: up to 3 outlets; per-outlet records; outlet-wise categorization; bank matching where records exist; missing and unclear items; a combined monthly report; accountant review. Out: inventory sync, inter-branch transfers, payroll, tax returns, real-time POS.

My initial preference was Candidate 1, because the interviews repeatedly raised month-end closing, categorization, bank matching and accountant review, and because INT-03 and INT-05 reported payments for accounting services (a market signal, not proof of Ledger Desk purchases).

## My architecture sketch (20 Dec 2026, recorded retrospectively)

**Honest note:** this sketch was written after `architecture.md` already existed as a 19 Dec draft. It is not evidence that I sketched the architecture first; it is the founder's shape, recorded for the record.

- **Channels:** secure web app + signed links for the MVP; WhatsApp, email commands and MCP as the primary customer channel were to come later. **Updated by my 20 Dec decision:** the MCP connector is in the MVP, read-only.
- **Face 1, the standalone worker:** collect the month's records; categorize; match the bank; send unclear entries to the owner instead of guessing; prepare the close package; send it to the accountant; take owner approval after sign-off; save the approved package and audit history. It never gives final accounting judgment, accountant sign-off or owner approval itself.
- **Face 2, the MCP connector:** controlled access from external apps; read records if authorized; import statements and receipts only with permitted access; show reports; carry approval status between accountant, owner and worker. Read-only in the MVP.
- **Core:** the role contract (allowed, forbidden, escalation); tools `collect_records`, `categorize_transactions`, `match_bank_records`, `request_clarification`, `prepare_close_package`; accountant review; owner approval; the three records (KSoR knows, SSoR tracks, DSoR acts). Memory is not a replacement for the records.
- **Trust:** separate authenticated accounts for owner and accountant; `company_id` and `outlet_id` on every record; Neon row-level security; separate role permissions; an audit of every import, edit, clarification, review, approval and rejection; no approval power for the worker. Hiding a button is not security.
- **Data:** company, users, outlets and transactions in Neon; KSoR rules versioned; SSoR case files in Neon; DSoR decisions and audit records append-only in Neon; receipts in private object storage; long closes in Cloudflare Workflows; short conversation state in Durable Objects; the customer's original data stays in the customer's own system.
- **Five non-negotiables:** no guessing; no silent posting; no unapproved rules; no cross-company access; no missing audit trail.
- **My recommendation at the time:** web app, one-outlet workflow, Neon, Workflows and controlled accountant/owner approvals first; MCP integrations later. The 20 Dec decision brought the read-only MCP into the MVP.

## Co-founder scope defence (draft for my review)

The co-founder wants more features. Three tempting additions, each tested against the scope's evidence rule (three pilot customers asking unprompted with the same reason, one customer blocked, or a law/professional requirement):

1. **WhatsApp as an MVP channel.** Tempting: INT-08 mentions WhatsApp payment confirmations and owners use it daily. Rule test today: no pilot customer has asked; nobody is blocked (the web app and signed links deliver the close). Draft defence: it waits. **My answer (founder):** "My decision: I will not add WhatsApp to the initial pilot. It expands the first slice and adds another channel before the core monthly-close workflow is validated. I will reconsider WhatsApp after validating the existing monthly-close workflow."
2. **Multi-outlet consolidation.** Tempting: INT-02, INT-05 and INT-09 have two outlets and say combining is hard. Rule test: no unprompted pilot request; a one-outlet close is not blocked. Draft defence: it is the first expansion, not the slice. **My answer (founder):** "My decision: I will keep the initial pilot limited to one outlet. I want to validate the complete monthly-close workflow for one shop before expanding to multiple outlets. Multi-outlet consolidation can be reconsidered after the first slice is proven."
3. **Tax filing.** Tempting: every owner must file, and the accountant already does it. Rule test: it needs a qualified signer and is outside the slice. Draft defence: it waits for an expert and evidence. **My answer (founder):** "I will keep tax filing outside the initial scope because it requires separate tax expertise, rules and approvals. The first priority is validating the monthly bookkeeping close."

If I cannot argue one out with evidence, it becomes a question for the pilot.

## What is not proven yet

- The slice, the spec and the scope are drafts I own; the expert must check the spec's accounting rules.
- No pilot customer has given written permission (all three requests are pending in `data-permission.md`).
- The MCP read-only tools are a decision, not a tested boundary.

## NEEDS HUMAN (exactly what I must do)

1. Have the qualified accountant review the spec's rules.
2. Send the permission requests and paste redacted replies into `data-permission.md`.
3. ~~Write "What I would do differently" and the reflection in my own words~~ done: both sections are below.
4. Commit, tag `step-17-done`, push - `step-17-done` exists.

## Gilsdorf rounds

- **Round 1 (19 Dec): 9/10.** Strong: the architecture names both faces, all three records and the rails; the spec's failure cases each map to a test; the scope refuses something with a rule. Below 10: it was a draft, and no permission existed.
- **Round 2 (20 Dec): 9.5/10.** Strong: the slice is recorded in `CLAUDE.md`, the records are correctly defined and their states kept apart, the DSoR operations are classified with MCP read-only, and the scope and architecture agree on the MCP decision. Below 10: the spec is not expert-checked, no customer permission exists, and practice and reflection are pending.

## Practice questions

Practice: 11/11
Missed: none

## What I would do differently

I would write my founder architecture sketch and define the product scope before starting implementation, so every coding session follows the same clear decisions.

## Reflection

- **What I learned:** building one complete customer outcome is more valuable than building many incomplete features. I also learned how KSoR, SSoR and DSoR work together.
- **What was hard and how I got past it:** keeping architecture, scope and implementation consistent. I worked through it by reviewing the files, checking evidence, correcting contradictions and documenting decisions.
- **What I will learn next on my own:** more about secure multi-tenant architecture, database permissions, MCP read-only integrations, and how to test approval workflows safely.
