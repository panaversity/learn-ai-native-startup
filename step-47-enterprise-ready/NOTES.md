# Step 47 - Enterprise Ready: notes

**Done when (draft, written with my AI - confirm it is yours):** a larger customer's procurement,
security and legal questions have written answers with evidence, the product documentation, the
support playbook and the service levels exist, single sign-on works per company with tests, and a
prospect can try a sandbox with made-up data.

## What was built (22 Dec 2026, the engineering agent, in one session)

### Documents in `venture/docs/`

- `enterprise/gap-analysis.md` - three target accounts by segment and size only, what their
  procurement, security and legal teams will ask (marked public-source until I talk to real
  prospects), what we have with links, the gaps ordered by what blocks a sale, and a four-week plan.
- `enterprise/support-playbook.md` - channels, hours, severity levels with response targets,
  the support loop and escalation.
- `enterprise/service-levels.md` - the levels I propose, each saying what backs it. **No number is
  offered to a customer until it is measured**; today only staging checks exist.
- `enterprise/demo.md` - the sandbox and the scripted demo walkthrough.
- `product/` - eight customer documents: getting started, roles and permissions, the review screens,
  the connector and plugin, the API and integration, data and deletion, data protection for buyers
  (with the privacy filter's limits), and a 15-question FAQ. Each claim was checked against the code
  or an existing doc; none claims certification or verification that does not exist.

### Code in `venture/product/`

- `src/sso/` - single sign-on per company: a provider belongs to one company, and a sign-in is
  admitted only into that provider's company. A disabled provider admits nobody, an ambiguous domain
  is refused rather than guessed, and registration/listing are for the caller's own company and its
  owner. Migration `0011_sso.sql` (forced RLS; one issuer and one owner per domain).
- `deploy/auth.ts` - a clearly marked Better Auth SSO section, linked to the active organization.
  **It is commented code:** the installed better-auth has no SSO plugin export, so it is checked
  against the docs at deploy time, not here.
- `src/sandbox/` - the sandbox tenant: one made-up company (`sandbox-demo`), a reset that can only
  ever touch that constant company, and `deploy/sandbox.ts` for a nightly Cron trigger.
- Meanwhile, two fixes to earlier steps found by this session: the door now refuses a command that
  mixes currencies and measures the approval threshold on the exposure (a credit cannot hide a
  debit), and the approval-link route uses a checked mint.

## Tests and verification

| What | Result |
| --- | --- |
| `test/sso` (memory + Neon integration) | 14 passed |
| `test/sandbox` | 6 passed |
| `test/dsor` (with the two new money tests) | 21 passed |
| `test/approvals` (with the checked-mint tests) | 9 passed |
| `test/close-api` | 8 passed |
| Full product suite, 22 Dec | **506 passed, 16 skipped, 0 failed** |
| `tsc --noEmit` | clean (the SSO agent's run) |

## Tenant isolation

- An identity provider can only ever admit a user into its own company, and a second company
  cannot claim the same domain or issuer - proved in `test/sso` (memory and Neon).
- The sandbox reset takes no company id: it is a constant, and a test proves a customer company's
  rows are untouched after a reset.
- No cross-tenant leak was found by the suites in this session.

## What is NOT done (my tasks, or the founder's)

- **Deploy SSO** with a real identity provider and capture the proof (the plugin is not installed).
- **Deploy the sandbox Cron** (`"crons": ["0 3 * * *"]`) and wire its Neon store.
- **Prospect conversations** - the gap analysis is public-source until then; replace the rows with
  what real buyers say (anonymized).
- Support hours, time zone and retention periods; the service-level numbers; a lawyer's read of the
  remedy wording.
- Practice questions: done - **10 of 10**, no missed domains (answered on my own, 22 Dec 2026; marked afterwards from the README key).
- Decision log: the main decision for this step is yours (which gaps to build first, and the
  sandbox policy); log it before your AI argues the other side.
- Reflection, three lines in your own words; the tag `step-47-done` after a commit and push.

## Gilsdorf grades

Not graded yet: each document is a first draft, and the code is verified by tests, not by a reader.
The grades and their evidence go here after the founder's rounds.

## What I would do differently

The SSO agent applied `0011_sso.sql` to the Neon dev branch so its integration test could run; that
is a database change the founder should have approved first. `0012_usage_columns.sql` was written
but NOT applied. Practice habit: approve migrations before they run.
