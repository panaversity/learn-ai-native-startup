# Framework review: Ledger Desk against SOC 2

Drafted with my AI (21 Dec 2026). **This is preparation, not a certification and not a legal
opinion.** It maps the product to one framework's controls, names the gaps and an order to fix
them. No auditor has reviewed it, and nothing here may be shown to a customer as a claim of
compliance. The framework is the founder's decision (recorded as a draft below, to confirm in
`venture/docs/decision-log.md`).

## 1. The framework, and why

**Draft: SOC 2 (AICPA Trust Services Criteria), with GDPR mapped as the privacy law where it
applies. The founder decides.**

Why SOC 2:

- The buyer most likely to send a questionnaire is an **accounting practice reselling Ledger Desk
  to its clients**, or a client's finance team. Their security questionnaires are written around
  SOC 2's common criteria, so a SOC 2 mapping answers the questions they actually ask.
- SOC 2 is a **report about controls**, not a badge: a Type I report covers the design at a
  moment; a Type II report covers that the controls operated over a period. A customer can read
  it, which is why it is worth the preparation.
- Its **Privacy (P) criteria** overlap the GDPR questions we would receive anyway, so one mapping
  covers both.

What it is not:

- **GDPR is a law, not a framework.** Where it applies (a customer or a person in the EU, or an
  offer to people there), it applies whether or not we are certified to anything. This review
  maps the privacy criteria to it, but a lawyer must say whether and where it applies to us.
  The same is true of UK GDPR and of the data-protection law of any country a customer is in:
  the academy is country-neutral, so we do not assume one. A qualified local adviser confirms.
- **HIPAA is not the framework for bookkeeping.** It applies to health data held by covered
  entities and their business associates. If a clinic becomes a customer, that changes, and a
  specialist reviews it first.
- **A framework mapping by an AI is a draft.** As the step says: use it to prepare, and have a
  qualified person review it before claiming anything.

## 2. How to read the table

| Status | Means |
| --- | --- |
| **Met in the product** | Code or a migration enforces it, and a test covers it. |
| **Met by a provider** | Cloudflare or Neon says it in their own compliance pages; their report is not ours and we have not obtained it. |
| **Partly** | Something real exists, but a buyer's control would fail on the missing part. |
| **Gap** | Nothing yet. |

Evidence is a file with a line range where there is code, or a document. The product paths are
under `venture/product/`; documents are under `venture/`.

## 3. The controls

| Ref | Control (in plain words) | Where it is met today | Status | Gap and fix |
| --- | --- | --- | --- | --- |
| CC1.1 | The company shows a commitment to integrity and ethical values. | `venture/docs/decision-log.md` records decisions with who decided; `docs/security-review.md` states what is accepted and why. | **Gap** | No written code of conduct or security policy. Write a one-page policy the founder signs. |
| CC1.4 | The people have the competence for their roles. | The founder's own learning; `venture/founder-bio.md`. | **Gap** | No security training or evidence of it. Record what the founder has read and done; the academy's steps are not a training certificate. |
| CC2.2 | Internal communication of duties. | `venture/CLAUDE.md`, `venture/product/CLAUDE.md`, `AGENTS.md`, the step `NOTES.md` files. | **Partly** | The rules are in the repo, but there is no security-policy acknowledgement. |
| CC2.3 | Communication with customers about security. | `venture/docs/privacy-notice.md` (draft), `pilot-terms.md` (draft). | **Partly** | No published security page or contact yet. `venture/docs/security/security-page.md` is the draft; the address is a gap. |
| CC3.1 | Objectives for risk assessment. | `docs/security-review.md` section 1 (threat model); `docs/debt-audit.md`. | **Partly** | No risk register with owners and dates. This file's section 4 is a first version. |
| CC3.2 | Risks are identified and analysed. | The threat model in `security-review.md`; the debt audit. | **Partly** | Not repeated on a schedule, and fraud risk is not covered. |
| CC3.3 | Fraud risk is considered. | The door refuses out-of-role commands (`src/dsor/door.ts:101-215`); the approval is claimed exactly once (`door.ts:123-152`). | **Partly** | No written fraud-risk assessment. |
| CC3.4 | Changes that affect controls are assessed. | The deploy checklist (`docs/deploy.md`) asks for typecheck, tests and migration care. | **Partly** | Add the security-documents check (done this step) and a migration policy. |
| CC4.1 | Monitoring of controls. | The Vitest suite, including the cross-tenant suite (`test/cross-tenant/isolation.test.ts`). | **Partly** | No continuous monitoring, alerting or internal audit. A test suite is not monitoring. |
| CC5.1 | Control activities. | The role table (`src/core/roles.ts:3-30`), the door, the tenant module, the tests. | **Met in the product** | - |
| CC5.2 | Technology controls. | The tenant and role checks in code; RLS in the migrations. | **Met in the product** | - |
| CC5.3 | Segregation of duties. | One founder does everything. | **Gap** | Impossible to segregate with one person; state it honestly, add a second person for production access before a real customer's books. |
| CC6.1 | Logical access is limited to authorised people. | The company comes from the session (`src/tenant/module.ts:18-24`); roles from one table (`src/core/roles.ts:3-30`); forced RLS on every product table (`migrations/0001_tenant_and_rows.sql:18-31`, `0003_usage.sql:18-24`, `0004_door_records.sql:49-83`, `0006_privacy_placeholders.sql:21-27`, `0007_search_pgvector.sql:53-66`). | **Partly** | Multi-factor authentication is not enforced or verified, no SSO for enterprise yet, and admin access to production has no break-glass procedure. Confirm Better Auth's MFA settings and record the session lifetime. |
| CC6.2 | Users are registered and removed on request. | Better Auth's organization plugin (`migrations/0004_better_auth.sql`), `MembershipStore.remove` (`src/tenant/memberships.ts`), and now the monthly access review (`src/compliance/access-review.ts`). | **Partly** | No deprovisioning runbook, and the review is not scheduled or delivered yet. |
| CC6.3 | Access is role-based and least-privilege. | `src/core/roles.ts`; the worker's `ledger_worker` role has no BYPASSRLS and no DDL (`venture/docs/decision-log.md` 19 Dec); grants per table (`migrations/0004_door_records.sql:85-103`, `0007_search_pgvector.sql:68-77`); the new audit log is owner-readable only (`migrations/0008_audit_and_retention.sql`). | **Partly** | The audit events are not yet emitted from the live sign-in and role-change paths (deploy work). |
| CC6.6 | Boundary protection. | HTTPS on Cloudflare; signed links; constant-time key comparison (`venture/docs/security-review.md` section 2); API key scopes (`docs/platform-policy.md`). | **Partly** | No WAF rules, no penetration test, rate limits are partial. |
| CC6.7 | Data in transit and at rest. | TLS by the providers; Neon states TLS 1.2+ in transit and AES-256 at rest (Neon's security page). | **Met by a provider** | R2 and Cloudflare settings must be confirmed from their own pages, and we hold no keys of our own. |
| CC6.8 | Protection against malicious software. | The founder's machine and the AI tools. | **Gap** | No device policy or endpoint controls. Write one. |
| CC7.1 | Detection of configuration and vulnerabilities. | `npm audit`; the privilege tests (`test/worker-grants.integration.test.ts`). | **Partly** | No dependency policy, no secret scanning in CI we own, no code scanner. |
| CC7.2 | Monitoring for anomalies. | Usage rows (`src/usage/usage.ts`); the door's records. | **Gap** | No alerting on failed sign-ins or refusals. The audit log is the raw material; the alerts are not built. |
| CC7.3 | Incident evaluation. | Nothing yet. | **Gap** | No incident-response plan, severity levels or contact. |
| CC7.4 | Incident response. | Nothing yet. | **Gap** | Same; write the plan and name who answers. |
| CC7.5 | Recovery from incidents. | Nothing yet. | **Gap** | No restore test (see A1.2). |
| CC8.1 | Change management. | Git with small commits, tags per step; tests and typecheck; `docs/deploy.md` staging-then-production; the DSoR record of decisions. | **Partly** | No code-review by a second person (one founder), no branch protection recorded, no rollback test. |
| CC9.1 | Business-disruption risk. | Nothing yet. | **Gap** | No insurance, no continuity plan. |
| CC9.2 | Vendor management. | `venture/docs/security/subprocessors.md` (this step) and `docs/stores.md`. | **Partly** | No signed DPAs and no vendor review with dates. |
| A1.1 | Capacity is managed. | Cloudflare and Neon scale by design; the debt audit names the 10x risks. | **Partly** | No load test; the 10x fixes in `docs/debt-audit.md` are not all done. |
| A1.2 | Backups and recovery. | Neon's daily encrypted backups (Neon's security page). | **Met by a provider** | Restore has never been tested, and R2 and Durable Objects are not covered. Do a restore drill. |
| A1.3 | Recovery from incidents is tested. | Nothing yet. | **Gap** | Same drill. |
| C1.1 | Confidential information is identified. | `docs/stores.md`, `docs/personal-data-flows.md`, `docs/data-permission.md`. | **Met in the product** | - |
| C1.2 | Confidential information is disposed of. | Deletion with proof (`src/deletion/deletion.ts:45-77`, `docs/deletion.md`); retention job (`src/compliance/retention.ts`, this step). | **Partly** | The deletion scripts run on the in-memory world (`--dry-run`); the retention periods are proposals. |
| P1-P8 | Privacy: notice, choice, collection limits, use, retention, quality, access. | `venture/docs/privacy-notice.md` (draft); the data flows; the retention policy; deletion. | **Partly** | No consent mechanism, no data-subject-request process with an address, no lawyer review. |

## 4. The gaps, grouped

1. **Papers and policy (CC1, CC2, CC3, CC5, CC9, C1):** no written security policy, risk
   register, incident-response plan, business-continuity plan, vendor review or device policy.
2. **People and access (CC6, CC5.3):** no MFA, no break-glass, one person holds every role, no
   deprovisioning runbook, no history of access reviews yet.
3. **Monitoring and response (CC4, CC7, A1):** no alerting, no uptime monitoring, no restore
   drill, no incident record.
4. **Vendors and data protection (CC9.2, P):** no signed DPAs, provider settings unconfirmed,
   privacy notice unreviewed, no contact address, retention periods undecided.
5. **Independent assurance (CC4, CC7.1, CC6.6):** no penetration test, no SOC 2 readiness
   assessment, no external audit.

## 5. Remediation sequence

Ordered by what loses a deal first / costs least for its effect. The founder sets the order.

1. **Write the policy pack** (security policy, incident response with a contact, device policy,
   risk register). Days of work, and every questionnaire asks for it.
2. **Vendor DPAs and the provider settings** (Cloudflare, Neon, the model providers): sign the
   DPAs, turn prompt logging off, record each retention. Needed before real books.
3. **Access hardening:** enforce MFA for the founder and any production access, a break-glass
   procedure, and schedule the monthly access review to the owner.
4. **Wire the audit events** from the live sign-in, role-change, export and deletion paths, and
   the retention job to a Cron Trigger with the founder's decided periods.
5. **Monitoring and recovery:** uptime and error alerts, one restore drill with its record.
6. **Independent checks:** a penetration test, then a SOC 2 readiness assessment with an
   auditor; only after that, a Type I and then a Type II report.

## 6. What this review is not

- Not a certification, a SOC 2 report, or an opinion that the product "is compliant".
- Not a legal opinion on GDPR or any data-protection law.
- Not a substitute for the auditor's readiness assessment, which comes after the founder decides
  to pursue a report.
- The controls are mapped from the product as of 21 Dec 2026; the ones marked partially met
  change as the gaps in section 4 close.
