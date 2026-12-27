# Three questions, my company

Written with my AI on 22 Dec 2026. This page opens Demo Day: the academy's three questions, answered
for Ledger Desk, each with linked evidence.

## 1. What did I build?

**A Universal AI Application**: one product with a shared core I own and two faces - a standalone
AI Worker and MCP Apps inside Claude, ChatGPT and other AI apps.

For Ledger Desk that is a bookkeeping and monthly-close worker for independent shops: it takes
receipts and bank lines, categorizes, matches, asks about unclear lines, prepares the owner's
review package, and posts only through a governed door. The same core serves the worker and the
MCP connector.

Evidence: `../product/docs/architecture.md`, `scope.md`, `universal-ai-application.md` (the five
tests), `../product/src/tools/registry.ts` (one tool layer for both faces).

## 2. How did I build it?

With **durable AI Workers, MCP Apps and the three governed records**:

| Part | What it is here | Evidence |
| --- | --- | --- |
| A durable AI Worker | Pi Durable in Cloudflare Durable Objects, one object per conversation, Workflows for the close, outbox and Queue design | `../product/src/worker/pi-runtime.ts`, `../product/src/workflow/`, `step-18` and `step-19` NOTES |
| MCP Apps | The connector with tools, screens and long work; a review screen and a dashboard | `../product/src/mcp/`, `../product/src/screens/`, `../product/src/dashboard/` |
| KSoR - knows | 20 admitted rules, each with a source and a version cited in decisions | `../ksor/` (in `venture/ksor/`), `../product/src/worker/ksor.ts` |
| SSoR - tracks | One append-only case file per shop-month, origins and two times, corrections that supersede | `../product/src/casefile/` |
| DSoR - acts | The governed door: authority re-checked, idempotency, a decision before any answer, an intent before any side effect | `../product/src/dsor/` |
| Trust | Better Auth, roles, forced row-level security, cross-tenant tests | `../product/src/tenant/`, `../product/test/cross-tenant/`, `security/security-page.md` |

The product tests: **532 passed, 16 skipped, 0 failed** (22 Dec 2026).

## 3. How did I enter the market?

With the **Piggyback Protocol Pivot** as the route: piggyback on where shops already work
(QuickBooks/Xero and the owners' existing accountants), standardize behind one door with adapters,
and pivot to independence only on measured triggers.

Honest state:
- **The route is recorded** (piggyback first) in `vertical-decision.md` section 6.
- **The channel is not chosen yet.** `channel.md` still has its founder fields blank, and the step
  41 experiments have not run.
- **No pivot decision has been made.** Staying expert-in-the-middle is the current choice by
  default, and the pivot triggers are not set with thresholds.
- **The numbers that would test it do not exist**: no customers, no CAC. `funnel.md` is a template.

So: the strategy is written, and the market evidence is thin. The next step is one channel
experiment with real shops (`gtm/pipeline-report.md` has the report designed for it).
