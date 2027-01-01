# Debt audit

**2026-12-25, by the AI, on its own code.** No person has read the findings against the code yet. It looks at ten times the pilot: 50 shops, two years of books, 300 bank lines a month.

**How it was measured:** a local Postgres with 330,000 bank lines, 275,000 entries, 120,000 proposals and 600,000 audit rows, and tests that count connections and statements. A local database answers in a tenth of a millisecond. A real one across a network takes many times that, so **trips count more than the time of a query**.

The book lessons 33.8, 34.8 and 35.8 weren't read: the site can't be opened from the AI's computer. Someone should compare this list with theirs.

## Brittle

| # | Where | Evidence | At ten times |
| --- | --- | --- | --- |
| D1 | `src/channels/send.ts`, `sendWaiting` | A message that fails was tried again every ten minutes for ever, oldest first, and only a log line said so. And "at most twenty" didn't hold: a test found 26 taken in one turn | One closed mailbox costs work all day. With the limit working, twenty dead messages would have stopped all others of that shop |
| D5 | `src/events.ts`, `onSchedule` | Every ten minutes, one run visited every shop in turn, with at least two connections each | One slow shop delays all behind it, and the run dies when it reaches the platform's limit |
| D6 | `src/closing/monthly-close.ts` | A close holds 500 lines, but the bank feed may bring more. It was found out only at the end | The owner answers a hundred questions, and then hears that the month can't be closed |
| D7 | `cloudflare.config.ts`, the queue named `...-failed` | Work that failed six times goes there, and nobody is told | A lost reply looks like silence. A lost usage row makes our numbers wrong |
| D8 | `src/coordinator.ts` | One object answers for all shops before any work starts | It holds far more than 50 shops. If it is away, nothing starts anywhere, which is what a stop switch should do |

## Expensive

| # | Where | Evidence | At ten times |
| --- | --- | --- | --- |
| D2 | `src/dsor/door.ts`, `receiveLines` | One connection for each bank line: **607 for 600 lines** | 300 lines took 3 seconds on this computer. On a real network the bank's call times out |
| D3 | `src/dsor/native-neon.ts`, `postEntries` | One trip for each entry: **302 for 300** | The month stays locked meanwhile |
| D4 | `src/books.ts`, `monthReport` | The month was read four times: **16 connections** for one page. The four parts could also disagree | An accountant with twenty shops opens twenty reports |
| D9 | `src/db.ts` | Each piece of work opens its own connection. A read through the door takes three: role, books, answer | Slow answers, first of all. Neon's pooler takes the number |
| D10 | `migrations/` | No index by month. A month's lines read all of the shop's 7,200 lines, in **1.7 ms**. The slowest query of ten took 2.1 ms | Not a problem yet. It grows with a shop's years, not with the number of shops |

## Thin tests

| # | Where | Evidence |
| --- | --- | --- |
| D11 | All of `test/` | Nothing tests a shop with two bank accounts, because the product has one `bank` account for each shop. If an owner puts two accounts in one file, a transfer between them becomes two questions. **Fixed on 2026-12-31**, see `debt-plan.md` |
| D12 | `evals/` | No model has ever run against the twenty requests, so there are no recorded answers. CI can only check that the file is whole |
| D13 | `src/channels/graph.ts`, `src/email.ts` | Meta's and Cloudflare's side is made up in every test. No real message was ever sent |

## Migrations

| # | Where | Evidence |
| --- | --- | --- |
| D14 | `scripts/migrate.ts` | Each file runs in one transaction. An index on a large table then stops writing while it is built, because `CREATE INDEX CONCURRENTLY` can't run there. A busy table can also make a migration wait, and everybody waits behind it |

## Missing limits

| # | Where | Evidence |
| --- | --- | --- |
| D15 | `src/coordinator.ts:7` | The budget counts messages, not dollars. One long message can cost what fifty short ones do |
| D16 | `outbox`, `audit`, `steps`, `events_out`, receipts | Nothing is ever deleted |

## Drift from `CLAUDE.md`

| # | Where | Evidence |
| --- | --- | --- |
| D17 | `.github/workflows/product.yml` | Actions were named by a tag that can be moved. A red check didn't stop a merge to `main`, until the founder set the rule on 2026-12-31 |
| D18 | `src/pi-worker.ts`, `src/sdk-worker.ts` | The lab of step 16 ships with the product, and brings a second agent framework along, which `CLAUDE.md` says to avoid |

## Looked at, and fine

Matching compares every line with every document: 500 with 500 takes milliseconds. Every process step has a fixed key. All tables of shops' data have forced row-level security. Money is in cents everywhere.
