# Security questionnaire answers

Drafted with my AI (21 Dec 2026), answered from this repository. **Preparation, not a
certification.** Every answer either points at evidence or is marked **GAP**. Nothing here has
been reviewed by an auditor or a lawyer, and no answer claims a certificate we do not hold. Paths
are under `learn-ai-native-startup-fork/venture/` unless they start with `product/`.

How to read: **Yes / Partly / No / GAP**, then the evidence. A "Yes" means the control exists in
the repo; it does not mean an auditor has verified it.

## Company and compliance

**Q1. Are you certified (SOC 2, ISO 27001, or another)?**
No - **GAP.** There is no audit report or certificate. The SOC 2 preparation map is
`docs/security/framework-review.md`. We say plainly that we are not certified and do not use
"certification-ready".

**Q2. Do you have a written security policy?**
No - **GAP.** The rules live in `CLAUDE.md`, `product/CLAUDE.md` and `AGENTS.md`, which are
instructions, not an approved policy. A one-page signed policy is the first remediation item in
`framework-review.md` section 5.

**Q3. Do you have an incident-response plan?**
No - **GAP.** `docs/security-review.md` is a threat model, not a response plan. There is no
severity scheme, on-call or notification commitment.

**Q4. When was your last penetration test?**
Never - **GAP.** No penetration test has run. The Promptfoo red-team config exists
(`product/evals/redteam/promptfooconfig.yaml`) but has not been run (it needs staging and a model
key), and a red-team run by an AI is not a penetration test.

**Q5. Do you carry cyber insurance?**
No - **GAP.**

**Q6. Which data-protection laws apply to you?**
To be determined by a qualified adviser - **GAP.** We are a multi-tenant product and do not
assume one country: the law where the customer and we operate applies, and GDPR (or UK GDPR)
applies where EU/UK people's data is processed. `docs/security/framework-review.md` section 1
says what is mapped and what is not a legal conclusion.

**Q7. Are you HIPAA compliant?**
Not applicable to bookkeeping today - to confirm. We are not a healthcare business or business
associate, and we hold no health data. If a clinic became a customer, a specialist would review it first. No HIPAA certificate is claimed.

## Data handling

**Q8. What customer data do you process?**
Business books (transactions, entries, accounts, periods), receipts and documents, messages,
case records, approvals, usage rows and the audit log. Evidence: `docs/data-permission.md`,
`product/docs/stores.md`, `docs/privacy-notice.md`.

**Q9. Where is customer data stored?**
In Neon Postgres (structured records) and Cloudflare R2 (receipts), with Durable Objects,
Workflows and Queues for running state. Evidence: `product/docs/stores.md`, `product/docs/architecture.md`.

**Q10. Is data encrypted in transit?**
Yes, HTTPS/TLS for connections. Evidence: the Worker and MCP server run on Cloudflare over HTTPS
(`product/docs/architecture.md`); the providers' in-transit encryption is their claim.

**Q11. Is data encrypted at rest?**
By our providers, not by us. Neon states AES-256 at rest and TLS 1.2+ in transit on its security
page. Cloudflare's R2 and storage settings are **to confirm** - **GAP** in our own record. We hold
no encryption keys of our own.

**Q12. Do you train AI models on customer data?**
No. We do not train or fine-tune models. We also require providers not to train on our data, but
each provider's setting is **not yet confirmed** - **GAP**: see `docs/security/subprocessors.md`
and `product/docs/platform-policy.md` (TO CONFIRM).

**Q13. Which AI/model providers see customer data?**
Google (Gemini) for the worker today; OpenRouter and Anthropic appear in evaluation runs. Each is
listed with what it sees in `docs/security/subprocessors.md`. No provider has a signed DPA yet -
**GAP**.

**Q14. Do you send personal data to models?**
Only what a job needs, after the step 31 privacy filter. It is a measured layer, not
anonymization: the rules-only baseline found 100% of emails, phones, account numbers and test
secrets but 0% of person names; the model run is pending. Evidence:
`product/docs/privacy-filter-eval.md`, `product/src/privacy/flows.ts` (fail-closed).

**Q15. How is one customer's data kept apart from another's?**
By a tenant key on every table with forced row-level security, and the company taken from the signed-in session, never from input. Evidence: `product/src/tenant/module.ts:18-24`,
`product/migrations/0001_tenant_and_rows.sql:18-31`, `0003_usage.sql:18-24`,
`0004_door_records.sql:49-83`, `0006_privacy_placeholders.sql:21-27`,
`0007_search_pgvector.sql:53-66`, tested by `product/test/cross-tenant/isolation.test.ts`.

**Q16. Do you have a data-retention policy?**
Partly. `product/src/compliance/retention.ts` implements it per data class with a scheduled job,
and `product/migrations/0008_audit_and_retention.sql` holds the policy table (not applied). The
periods are still proposals - **GAP** until the founder decides them; the job deletes nothing
under a proposal.

**Q17. Can data be deleted on request?**
Partly. The deletion logic and verification exist (`product/src/deletion/deletion.ts`,
`product/docs/deletion.md`), but the scripts run on the in-memory world (`--dry-run`) and have no
production adapter yet - **GAP**. There is also no published contact address yet - **GAP**.

**Q18. Where is your data hosted (data residency)?**
Neon in AWS `ap-southeast-1` (Singapore), a recorded founder decision. Cloudflare serves globally
and its data-localization options are not configured - **to confirm**.

**Q19. Do you log customer content?**
No. Logs carry company, tool and correlation id only; AI Gateway prompt logging is to be off at
deploy. Evidence: `product/docs/stores.md`, `product/docs/personal-data-flows.md` row 6.

**Q20. What are your backup and recovery arrangements?**
Neon performs daily encrypted backups (its claim). A restore has **never been tested** - **GAP**.
Durable Objects, Workflows and R2 are not covered by a tested recovery plan.

## Access control

**Q21. How do users sign in?**
Better Auth with the organization plugin (migration `0004_better_auth.sql`); the tenant module
builds the caller from the session (`product/src/tenant/module.ts:31-34`). The deployed sign-in
path is not verified from here.

**Q22. Is multi-factor authentication enforced?**
No evidence - **GAP.** It is not configured or verified in this repo. This is remediation item 3
in `framework-review.md`.

**Q23. Do you have role-based access control?**
Yes, in code: three roles (owner, reviewer, viewer) in one table (`product/src/core/roles.ts:3-30`),
checked in the door and every tool.

**Q24. Is access least-privilege?**
Partly. The Worker's database role has no BYPASSRLS and no DDL, and each table grants only what it
needs (`product/migrations/0004_door_records.sql:85-103`, `0007_search_pgvector.sql:68-77`).
Admin access to the Neon owner role and the Cloudflare account has no break-glass procedure -
**GAP**.

**Q25. Do you review who has access, regularly?**
The control now exists: a monthly per-company access review to the owner
(`product/src/compliance/access-review.ts`). It is **not scheduled or delivered** yet, and no
review history exists - **GAP** until it runs.

**Q26. Do you have an audit log of administrative and data actions?**
The audit log is built (`product/src/compliance/audit.ts`, `product/migrations/0008_audit_and_retention.sql`) with owner-only reads and append-only storage, beside the DSoR door's records. The live sign-in, role-change, export and deletion paths are **not wired to it yet** - **GAP**.

**Q27. What happens to access when someone leaves?**
`MembershipStore.remove` removes a membership, and a removed member is refused at the next request because the role is re-read every time. There is no deprovisioning runbook - **GAP**.

**Q28. Do you run background checks on staff?**
No - **GAP.** One founder, no employees.

## Application security

**Q29. Do you validate input?**
Yes: Zod schemas at every boundary (tool inputs, API bodies, stored records). Evidence:
`product/CLAUDE.md` ("Schemas and validation"), `product/src/dsor/door.ts:20-25`.

**Q30. Do you protect against prompt injection?**
Partly. Tool results are returned as data, the KSoR only shows approved rules, and the model never decides authority, arithmetic or the company (`product/src/dsor/door.ts`, `product/CLAUDE.md`). A red-team run has not happened - **GAP**.

**Q31. Can the AI take actions without a person?**
It can call tools within a member's role; it cannot approve a close for a person, and every write goes through the door's controls. Evidence: `product/docs/platform-policy.md`, `product/src/dsor/door.ts:101-215`.

**Q32. Do you have a secure development lifecycle?**
Partly: TypeScript strict, tests, typecheck, small commits and tags (`AGENTS.md`). One person writes and reviews the code - **GAP** on independent review.

**Q33. How do you manage vulnerabilities and dependencies?**
`npm audit` is in the deploy checklist. There is no dependency-update policy or code scanner - **GAP**.

**Q34. Is there a code review before release?**
Only by the founder - **GAP** (no second reviewer).

## Availability and resilience

**Q35. Do you offer an SLA?**
No. The pilot terms say there is no service level yet (`docs/pilot-terms.md`).

**Q36. Do you monitor uptime and errors?**
No external monitoring or alerting - **GAP.**

**Q37. Do you have a disaster-recovery plan?**
No tested one - **GAP.**

**Q38. How do you test changes before production?**
`product/docs/deploy.md`: typecheck, tests, then staging before production. Staging has been deployed for earlier demos, not for the current version.

## Vendors and third parties

**Q39. Who are your subprocessors?**
Cloudflare, Neon, Google, and (when used) OpenRouter, Anthropic; Meta for WhatsApp; Stripe planned. The full list with what each sees is `docs/security/subprocessors.md`.

**Q40. Have you signed DPAs with them?**
No - **GAP.** None is signed. Each provider offers terms (Neon and Stripe publish DPAs; the others are to obtain), but nothing is signed in this venture's name.

**Q41. Do you review vendors for security?**
No formal review - **GAP.** The subprocessor list is the first inventory.

## Privacy

**Q42. Do you have a privacy notice?**
A draft (`docs/privacy-notice.md`), not reviewed by a lawyer - **GAP**.

**Q43. How does a person exercise their access or deletion rights?**
The deletion path exists (Q17), but there is no published contact or request procedure - **GAP**.

**Q44. Do you have a lawful basis and consent for processing?**
**GAP** - to be decided with a lawyer. The pilot permission request is in `docs/data-permission.md`, and no customer has replied yet (all pending).

**Q45. Do you collect sensitive personal data?**
The product can carry personal data in messages and receipts (names, phones, account numbers) and the books themselves. It does not ask for health, biometric or government-id data. The privacy filter is the measured layer (Q14).

## Payments and customer rights

**Q46. Do you handle card data?**
No. Stripe is planned for step 37 and would handle payment details itself (`docs/security/subprocessors.md`).

**Q47. Do customers have audit rights?**
No written audit right - **GAP.** The pilot terms are a draft and do not grant one.

**Q48. Are you insured?**
No - **GAP.**

---

## The summary a buyer should take away

We have real controls in the product - tenant isolation with forced RLS, a role contract, the
governed door, approved-only expert rules, a measured privacy filter, deletion logic, and now the
audit log, access review and retention job - and we have honest gaps in the company around it:
policy, people, monitoring, vendor agreements, independent testing and certification. The
remediation order is in `docs/security/framework-review.md` section 5. We would rather say that
plainly than claim a badge we have not earned.
