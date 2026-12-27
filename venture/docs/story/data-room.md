# Data room

Written with my AI on 22 Dec 2026. An index of what an investor or an enterprise buyer would ask
for, where each document lives, and who may see it. **Sensitive originals stay outside this public
repo** (the founder's private folder): signed agreements, personal financial records, customer
data, keys.

## The index

| Document | Where it lives | Status | Who may see it |
| --- | --- | --- | --- |
| Idea gate | `venture/docs/idea-gate.md` | exists | public fork |
| PMF verdict | `venture/docs/pmf-verdict.md` | template, no data | public fork |
| Launch gate | `venture/docs/launch-gate.md` | **missing** (not written yet) | - |
| Scale gate | `venture/docs/scale-gate.md` | built in step 51 | public fork |
| Metrics and definitions | `venture/docs/metrics.md` | exists; targets PROPOSED | public fork |
| Funnel and CAC | `venture/docs/funnel.md` | template, numbers blank | public fork |
| Unit economics | `venture/docs/unit-economics.md` | exists; mostly estimated | public fork |
| Contribution code | `venture/product/src/reports/contribution.ts` (+ its tests) | exists | public fork |
| Financial model | `venture/docs/finance/plan.md`, `raising.md`; code in `src/reports/financial-model.ts` | exists; assumptions | public fork |
| Cap table | `venture/docs/finance/raising.md` | assumed numbers, no real term sheet | public fork |
| Security page | `venture/docs/security/security-page.md` | exists | public fork |
| Security review | `venture/product/docs/` (step 24) | exists; red team not run | public fork |
| Tenant isolation evidence | `venture/product/test/cross-tenant/`, the tracker's wall section | exists; suite passes | public fork |
| Pilot agreement, contract of success | `venture/docs/pilot-terms.md`, `contract-of-success.md` | **drafts**, unsigned | NDA only for a real signed copy |
| Case study | `venture/docs/story/case-study.md` | **template** - no client approved one | public fork |
| Investor memo | `venture/docs/story/memo.md` | exists | public fork |
| Traction | `venture/docs/traction.md` | exists (zero, honestly) | public fork |
| Interview evidence | `venture/evidence/interviews/` | anonymized notes only | public fork |
| Raw interview notes, consents | the founder's private folder | outside the repo | the founder; a grader on request |
| Accountant review | `venture/toolkit/tiny-worker/golden/README.md` (transcription), original message private | partly | public transcription; original by permission |
| Customer data, production database | Neon, the founder's account | outside the repo | never in Git |
| Keys and secrets | Cloudflare/Neon secret stores, `.env` (git-ignored) | outside the repo | never in Git |

## What is not ready for a buyer

- No signed contract, no customer data, no production deployment, no audited financial statements.
- The security review is not an audit or a certification.
- The numbers are estimates, and every one says so.

## The rule this index keeps

A document in this table either exists at the path given, or says it is missing or a template.
Nothing here is listed as done when it is not, and no customer's or founder's private document is
copied into the public repo.
