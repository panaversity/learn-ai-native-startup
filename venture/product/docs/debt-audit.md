# Debt audit

Audited with my AI (20 Dec 2026) as a senior engineer who must run this at ten times today's
customers. Each finding names its file, its evidence and what happens at ten times the load.
"Sprint 1" means it is fixed, with a test, in this step.

## Brittle parts

| # | Where | Evidence | At 10x | Status |
| --- | --- | --- | --- | --- |
| D1 | `src/tools/registry.ts` `sumPeriod` | Rows of PKR and USD were added into one `totalMinor`, printed as PKR | A wrong total for money: the worst kind of wrong | **Sprint 1 fixed** (one total per currency, abstains when mixed; test in `test/mcp.test.ts`) |
| D2 | `src/channels/whatsapp.ts` `parseMessage` | `JSON.parse` with no guard | A signed but malformed body crashes the handler | **Sprint 1 fixed** (test) |
| D3 | `src/dsor/door.ts`, `src/casefile/case-file.ts` | Ids from a per-instance counter (`decision-1`, `record-1`) | Two isolates write the same id for different rows: an audit trail that lies, and primary-key clashes | **Sprint 1 fixed** (random ids; test with two Door instances) |
| D4 | `src/workflow/monthly-close.ts` `runStep` | `attempts` is saved only after success; no retry cap | A permanently failing step retries forever and costs model calls each time | Fix in sprint 2 |
| D5 | `src/events/events.ts` `drain` | One throwing subscriber stops the rest; the spliced rows are lost | One customer's bad handler loses another's events | Fix in sprint 2 |
| D6 | `src/mcp/server.ts` `summarize` | Truncates JSON at 500 characters, possibly mid-escape | The model reads broken JSON and retries | Fix in sprint 3 |
| D7 | `src/mcp/server.ts` | No limit on request size or arguments | A huge request costs memory before any schema sees it | Fix in sprint 3 (with step 29's API limits) |

## Expensive shortcuts

| # | Where | Evidence | At 10x | Status |
| --- | --- | --- | --- | --- |
| D8 | `src/tools/registry.ts` `sumPeriod` | Reads every transaction of the period, then filters in memory | A year of rows per question, more per company | Fix in sprint 2 (push the filter into the port) |
| D9 | `src/casefile/case-file.ts` `openQuestions` | Loops over every matter and reads each history | Matters × records reads per list call | Fix in sprint 2 (one index/query by company) |
| D10 | `src/worker/conversation.ts` | The history grows without a cap | A long-lived conversation's object grows for ever | Fix in sprint 3 (a cap and a summary) |
| D11 | every model call | No caching, no router | Paying the frontier price for routine work | Step 29 (the model router) |

## Thin test coverage

| # | What is untested | Status |
| --- | --- | --- |
| D12 | `resources/read` for an unknown resource, `prompts/get` for an unknown prompt | Fix in sprint 2 |
| D13 | The door's `close_period` path | Fix in sprint 2 |
| D14 | The screen's HTML as a rendered page (no browser test) | Accept (needs a browser; step 34's client matrix) |
| D15 | The native Neon adapter and RLS (skipped without Neon) | Accept for now (my Neon branch; `rls.product.integration.test.ts`) |
| D16 | The Worker shell (`deploy/stage*.ts`) has unit tests but no integration test | Accept (the staging smoke test covers it) |

## Unsafe migrations

| # | Finding | Status |
| --- | --- | --- |
| D17 | No written migration policy (additive first, tested on a branch from production, a rollback path). `deploy.md` says it, the product does not enforce it | Fix in sprint 3: a short policy in `CLAUDE.md` |

## Missing limits

| # | Finding | Status |
| --- | --- | --- |
| D18 | No rate limit on MCP calls, confirmation codes or the API | Step 29 (per-key limit); accept until then with the step 24 reasons |
| D19 | The import caps rows at 5000 and the review payload at 16 KiB; the conversation and events have no caps | D10 and D5 cover them |

## Drift from `CLAUDE.md`

| # | Finding | Status |
| --- | --- | --- |
| D20 | `CLAUDE.md`'s "Where things live" doesn't mention `screens/`, `tasks/`, `events/`, `confirmations/`, `usage/` or `import/` | Sprint 1: added |
| D21 | The money rule was broken by D1 | Fixed by D1 |
| D22 | "Never report OUTCOME_UNKNOWN as success or failure" was not enforced for a claimed-but-unfinished key | Fixed in step 24 (F1) |
