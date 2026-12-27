# Ledger Desk - the memo

Written with my AI on 22 Dec 2026 for a pilot partner (an accountant or a small investor).
Every claim links to a file that exists. A claim with no evidence was removed, not softened.
Two pages at most. Paths in backticks are relative to `venture/docs/` unless they start with `venture/`.

## The problem

Independent retail owners with one to three shops do not keep their books alone: employees
enter the day's sales, the owner verifies, and an accountant does the month-end. Daily entry
mostly works; **month-end** is the difficulty - combining outlets, matching the bank, finding
missing receipts, making the summary. Three interviewed owners already pay PKR 12,000-15,000 a
month for accounting help. Source: `problem.md` (v5), `evidence/interviews/synthesis-1.md` and
`synthesis-2.md` (10 interviews).

What is not known: the hours it takes, and whether an owner would hand records to a new AI
service. Both are written as open, not as answered.

## The evidence

- **10 real interviews**, two syntheses, a problem statement rewritten five times from them:
  `evidence/interviews/`, `problem.md`.
- **5 prototype sessions** that changed the solution four ways: `evidence/prototype-sessions.md`.
- **An accountant reviewed all 20 golden cases** (her words transcribed; her name is not recorded
  yet): `toolkit/tiny-worker/golden/README.md`.
- **Zero paying customers, zero revenue, no signed pilot.** `traction.md` says it in one line.

## The product

One core, two faces: a standalone AI worker and an MCP connector inside Claude or ChatGPT, on
Cloudflare Workers, Pi Durable, Cloudflare Workflows and Neon under forced row-level security.
The worker takes receipts and bank lines, categorizes, asks about unclear lines, prepares the
month, and posts only through a governed door that records a decision for every command, with
approvals by signed link. A human owner approves; the worker cannot. Sources:
`product/docs/architecture.md`, `scope.md`, `security/security-page.md`.

The **Universal AI Application** framing: one product the founder owns, two faces, three governed
records. The five tests are answered honestly in `universal-ai-application.md` (two are not passed
yet).

## The numbers

| Number | Value | Status | Source |
| --- | ---: | --- | --- |
| Price per shop per month | PKR 2,500 (~$8.93 at 280) | **hypothesis, untested** | `first-price.md` |
| Direct cost per shop-month | $5.2075 | **estimated** (review is 96%) | `unit-economics.md` |
| Contribution I | $3.7211 | **estimated** | `first-price.md` |
| Margin | 41.7% | estimated; below both price floors | `unit-economics.md` |
| CAC | not measured yet | **PENDING** | `funnel.md` (template), `gtm/pipeline-report.md` |
| LTV | not measured yet | **PENDING** | `metrics.md` (targets PROPOSED) |
| Payback | not measured yet | **PENDING** | `finance/plan.md` |
| Runway | the founder's cash is private | **PENDING** | `finance/plan.md` |
| Break-even | 14 shops at $50/month fixed cost | assumed fixed cost | `finance/plan.md` |

The one number worth acting on: **review time decides the margin**. At double it, a shop loses
$1.2789 a month. A measured review time and a quoted accountant rate would change more than any
other input.

## The moat

- **Rules and review**: 20 admitted KSoR rules, each with a source, and an accountant review step
  the model cannot skip: `../ksor/` (in `venture/ksor/`), `edge-cases.md`.
- **The edge-case suite**: the harness runs expert cases and refuses unsourced ones:
  `edge-cases.md`.
- **The door**: one governed path to the books, with decisions recorded before answers:
  `product/docs/architecture.md`.

What is not yet a moat: no customer data, no years of judgment, no measured accuracy advantage.
The honest claim is "a design that could become a moat", not "a moat".

## The team

One founder (the owner of this fork) plus the AI co-founder, working about 10 hours a week
(`founders.md`). No committed domain expert yet; the accountant route is named
(`evidence/accountant-review-draft.md`). A founding pair is the design (`step-08`).

## The ask

**A pilot partner**: one independent shop, one month, and an accountant who will review one close
and quote her rate. That is what turns every PENDING number above into a measured one. A small
investment (see `finance/raising.md`) would additionally pay for that review and a year of runway;
the cap table there shows the dilution it would cost.

## Claim-to-evidence table

| Claim | Linked evidence | Strong enough? |
| --- | --- | --- |
| Owners struggle at month-end | interviews syntheses, problem v5 | yes (small sample) |
| Owners pay for accounting | 3 of 10, quoted amounts | partly (3 owners) |
| The product runs | 532 product tests; staging deployment | yes, for staging |
| The product earns money | nothing | **no - zero customers** |
| Review dominates cost | cost model, not a measurement | **estimated only** |
| This is a Universal AI Application | `universal-ai-application.md` | partly (3 of 5 tests) |
