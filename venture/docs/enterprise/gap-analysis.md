# Enterprise gap analysis for three target accounts

Drafted with my AI (22 Dec 2026) from public procurement requirements and the product as it exists.
It contains no prospect conversations yet: when I talk to larger prospects, their asks replace or
confirm the public ones, and this file is updated with what I heard (anonymized).

The three accounts are described only by segment and size. No company names appear in Git, in line
with the academy's privacy rule.

| Account | Segment | Size | Why it would buy |
| --- | --- | --- | --- |
| 1 | Accounting firm running books for small clients | 40-80 staff, ~300 client businesses | One place to run hundreds of closes, SSO for staff, a sandbox to try clients first |
| 2 | Retail chain with many outlets | 25-60 outlets, own finance team | One close per outlet, role separation, audit trail, a named support contact |
| 3 | Fintech or lender reviewing small-business books | 100-500 staff | Uptime and security guarantees, data processing terms, evidence it can show its regulator |

## What the three accounts' teams will ask for

Each row is a requirement a procurement, security or legal team commonly checks before a
multi-year contract. "Public" means it comes from published procurement material and typical
enterprise checklists, not from a conversation yet.

### Security team

| # | Ask | Source | Do we have it? | Evidence |
| --- | --- | --- | --- | --- |
| S1 | Single sign-on (OIDC and SAML), enforced per company | Public + account 1 and 2 | Built in step 47, not deployed | `venture/product/src/sso/`, `venture/docs/enterprise/...` |
| S2 | MFA for admins | Public | **No** | Better Auth supports it; not configured |
| S3 | A SOC 2 report or an equivalent attestation | Public | **No** - honest review only | `venture/docs/security/framework-review.md` (never call it a certification) |
| S4 | An independent penetration test and its remediation | Public | **No** - a security review exists, no external test | `venture/docs/security-review.md` |
| S5 | A subprocessor list with what each processes | Public | Partly | `venture/docs/security/subprocessors.md` |
| S6 | Data residency options | Public (account 3) | **No** - one region today | See the Plan below |
| S7 | Encryption in transit and at rest | Public | Yes for transit; at rest is the providers' | Platform docs |
| S8 | Role-based access, least privilege, an audit log | Public | Roles yes; audit log built and not wired | `src/core/roles.ts`, `src/compliance/` |
| S9 | Backup and restore evidence | Public (account 3) | **No** - a template only | `venture/product/docs/restore-drill.md` |
| S10 | Incident notification with times | Public | **No** written policy | - |
| S11 | A vulnerability disclosure route | Public | **No** | - |
| S12 | Cross-tenant isolation proof | Public | Yes - a suite that attacks it | `test/cross-tenant/`, `docs/stores.md` |

### Legal team

| # | Ask | Source | Do we have it? | Evidence |
| --- | --- | --- | --- | --- |
| L1 | A data processing agreement (DPA) and standard contract clauses | Public | **No** - a privacy notice and pilot terms exist | `venture/docs/privacy-notice.md`, `pilot-terms.md` |
| L2 | Subprocessor terms and notice before changes | Public | **No** | - |
| L3 | Retention and deletion terms that match the product | Public | Partly - deletion exists, retention periods are not chosen | `venture/product/docs/deletion.md` |
| L4 | Breach notification times | Public | **No** | - |
| L5 | Liability caps, governing law, insurance | Public | **No** - needs a lawyer | - |
| L6 | Model-provider terms: does a provider train on our customers' data? | Public | **Not recorded** | A sentence per provider belongs in `subprocessors.md` |

### Procurement and finance

| # | Ask | Source | Do we have it? | Evidence |
| --- | --- | --- | --- | --- |
| P1 | An order form and invoicing on terms | Public | Templates exist | `venture/docs/order-form.md`, `renewal.md` |
| P2 | Volume pricing and a quote | Public | A first price only | `venture/docs/first-price.md` |
| P3 | Vendor onboarding and security questionnaire | Public | Answers drafted | `venture/docs/security/questionnaire.md` |
| P4 | References from similar customers | Public | **No** | - |
| P5 | Insurance | Public | **No** | - |

### The buyer's product team

| # | Ask | Source | Do we have it? | Evidence |
| --- | --- | --- | --- | --- |
| T1 | A written service level with a remedy | Public | Drafted, backed by the step 35 machinery, no production measurement | `venture/docs/enterprise/service-levels.md` |
| T2 | Support times and a named contact | Public | A playbook drafted | `venture/docs/enterprise/support-playbook.md` |
| T3 | Documentation their staff can use | Public | Drafted in step 47 | `venture/docs/product/` |
| T4 | A sandbox to try before buying | Public | Built in step 47 | `venture/docs/enterprise/demo.md` |
| T5 | Training and onboarding | Public | An onboarding doc exists | `venture/docs/onboarding.md` |
| T6 | An API and an integration path | Public | A public API exists, not mounted in production | `src/api/`, `venture/docs/product/api-and-integration.md` |

## The gaps, ordered by what blocks a sale first

1. **A deployable SSO** (S1). Accounts 1 and 2 each asked for it (publicly, as every enterprise buyer does); without it the security review stops early. Built in step 47; it needs the founder's deploy and a real identity provider to prove it.
2. **A DPA and subprocessor terms with model-provider data statements** (L1, L2, L6). Account 3 cannot sign without them; a lawyer must read them.
3. **The security questionnaire answers with evidence, not promises** (S3, S5, S11). The SOC 2 report takes months; an honest answers pack and a vulnerability route can go now.
4. **An independent penetration test** (S4). Required by all three before production data.
5. **Backups, restore evidence and an incident policy** (S9, S10, L4). The restore drill and the incident drill in step 35 are the first half.
6. **A service level the measurements can back** (T1). Today there is one staging Worker and no production measurement; promising 99.5 percent now would be a promise without evidence.
7. **The sandbox and docs in front of a real prospect** (T3, T4). Done in step 47; they need a real prospect to be useful.
8. **Data residency** (S6). Only account 3 asked; it is the most expensive. Decide after a real conversation.

## Plan

| Week | Work | Why this order |
| --- | --- | --- |
| 1 | Deploy SSO to staging; write the DPA draft and the subprocessor data statements; open a vulnerability disclosure route | The three cheapest items that unblock a security review |
| 2 | Assemble the answers pack from `questionnaire.md`; decide the incident notification times; run the restore drill | Legal and security need written answers, not code |
| 3 | Book the penetration test; fix what it finds; take the sandbox to one prospect | A real conversation replaces the public assumptions above |
| 4 | Propose a service level from measured staging data; set the support hours; get the DPA read by a lawyer | Promises last, evidence first |

## What is not in Git and why

Prospect names, contacts and their exact requirements stay out of the repository (academy rule:
never a real person's details). When a conversation happens, only the segment, the size and what was
asked are recorded here.
