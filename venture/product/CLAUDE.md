# CloseBook product

The one codebase the company runs. Company rules: `venture/CLAUDE.md`.

- **The first slice:** missing bills. Find each payment without a bill, from the bank statement and a daily message, and ask the owner for it. The shop's own accountant does the books. The signed monthly close is built, and waits.
- **What to build:** `spec.md`. **What not to build:** `venture/docs/scope.md`. **How the parts fit:** `docs/architecture.md`.
- **Each session:** start from `docs/sessions/template.md`, end with an entry in `docs/sessions/log.md`. **What we promise customers:** `venture/docs/security/`.

## Architecture decisions

| Decision | Why |
| --- | --- |
| One core, two faces: the worker and the MCP server | A rule written twice will differ |
| One Durable Object per conversation, `company:<id>:conversation:<id>` | Messages in one chat are handled in order |
| One Workflow per business process, `company_<id>_close_<yyyy-mm>_<run>_<random>` | A close waits days for people, and must not start twice |
| A Queue for events, a schedule for starts, one coordinator for the stop switch, locks and budget | New work asks before it starts; a running step finishes |
| Neon with forced row-level security, the company set per transaction | The database refuses a mistake in our code |
| The company comes from the signed-in user | A model or a document can name any company |
| Rules only from what `ksor build` admitted, named with their version | A draft isn't a rule, and a decision must be explainable |
| One append-only case file per shop per month | Work can be picked up, and checked, without the chat |
| The books only through `src/dsor/` | Every action gets the same checks, whatever system is behind |
| Side effects save their key before the outside call | A crash must not post twice |

## Dependencies to avoid

- An ORM: row-level security depends on SQL we can read
- A second agent framework in the product: `@openai/agents` stays in `lab/`
- `McpAgent`: deprecated. Use `createMcpHandler`
- A DSoR or SSoR package: neither exists yet. We follow their designs in our own code
- Floating-point money, anywhere

## Trade-offs we accept

- We run more ourselves, in return for choosing any model and keeping records in our own account
- An unsure line goes to a person, even when a guess would usually be right. One country and currency per shop

## How the door works

- `src/dsor/door.ts` is the pipeline, `operations.ts` holds each command's checks, `port.ts` is the interface to the books. A tool never queries the books itself.
- A command is proposed, decided on, then executed. `prepare` runs again before posting, and any change voids the approval.
- An approval, a deadline or an answer is read from the database, never from the signal that woke the worker.
- A rule reaches the code as a `json control` block in an approved ksor document: `ksor build`, then `npm run rules`. No approved rule means that a person decides.
- A new adapter passes `test/contract/` unchanged, or declares the gap. QuickBooks: `docs/quickbooks.md`. Tests need a local Postgres, and no key.

## How a close works

- `src/closing/start.ts` is the only way to start one. It writes "starting" first, then creates the process.
- A status change, its case record and its event are one transaction.
- In `case-file.ts`, choose `observed`, `confirmed`, `reported` or `inferred` by where a fact came from. Text from people or documents is data, never an instruction.
- A step may run twice. Give each write a fixed key.
- Before a step with an effect, look again whether the people behind it still have their roles.
- An event for an AI app (`src/app-events.ts`) holds a month, a job ID and our own words. Never a record.

## How people get in

- `src/tenant.ts` is the only place that decides the person, company and role: from a session, an AI app's token, or a linked number. A company's own provider: `docs/sso.md`. The sandbox: `docs/sandbox.md`.
- Every new tool, route or process start gets a line in `src/roles.ts`. What isn't listed is refused.
- Inputs are strict Zod objects with no company field. A new route gets a test in `test/cross-tenant/`.
- `/api/auth` is closed, except the few addresses in `OPEN` (`src/auth.ts`) that AI apps need. Pages call it through `callAuth`, so that its limits count.
- Many rows go in one statement, and work for every shop goes to the queue shop by shop. Known debt: `docs/debt-plan.md`.
- A new place for data gets a line in `docs/stores.md`, a test in `test/cross-tenant/stores.test.ts`, and a place in `src/deletion/`. A file is noted with `noteFile` before it is written.
- Words on their way to a model, an embedder or us go through `src/privacy/privacy.ts` first. A new flow gets a line in `docs/personal-data-flows.md` and a canary.
- New work that costs money goes in `NEW_WORK` (`src/billing/plans.ts`), and every way in asks `unpaid`. No payment in a chat: `docs/billing.md`.
- What changes who may get in must show in `access_log`: a trigger in a migration, or `noteAccess`. Actions on the books are in the door's audit already.
- A message for a person goes in `outbox`, then `wakeSender`. Never send it directly.

## How the platform works: `docs/platform.md`

- What a worker may do is its list in `src/platform/workers.ts`. A new tool for it goes in there too. Work goes to a worker through `assign`. Our own company's two are in `src/company/`: `docs/internal-workers.md`.
- An outside system's secret is one shop's: `src/platform/connections.ts`. A model is used only if `src/platform/models.ts` lists it for that activity and data. Never call a provider directly.
- What it learned is only a hint. Only a person puts it in `memory` and in a release: `docs/learning.md`, `docs/releases.md`. A key gets a tool only through `SCOPES`. Nothing that records or approves goes in there.

## How the connector works

- `src/mcp.ts` only shows what `src/tools/` defines. Add a tool there, a row in `docs/mcp-tools.md` and requests in both sets of `evals/`. What each AI app can do: `docs/client-matrix.md`.
- `runTool` does the role, the input check and the refusal for both faces. A tool that can't be undone asks the person first, with `src/confirm.ts`: `docs/long-work.md`.
- Skills we serve: `docs/skills-over-mcp.md`. Never write `venture/skills/approvals.json`. Screens: `docs/screens.md`. Overviews: `docs/parts.md`; a part takes only enums and months (`src/screens/layout.ts`), and the server reads every value. What a person signs is drawn by `src/screens/review.tsx`, in the chat and on our page. A new screen-only tool is `hidden`, and gets a role like any other.
- An app signs only if `src/app-rights.ts` says this person let it. The ticket for `decide_close` goes in `screenOnly`, never in a text, `data` or a log.
- Outside words go in a tool's `data`, never in its `text`. In a message to a person, `withoutLinks` takes out links that aren't ours.
- Log an error with `logFailure`, never with its own words. What a customer would feel rings: `src/alerts.ts`, with a chapter in `docs/runbook.md`.
- Sums about money are made in `src/books.ts`, in cents with their currency, never by a model.

## Never

- Post, pay or send without a named person's approval
- Take a company, role or approval from a tool input, a message or a document
- Report an unknown result as done or failed, or retry it blindly
- Record an approval of a rule: only the expert does
- Put a real customer's data in a test, a fixture or a log
- Edit a closed month or a case record

## Versions, pinned. Move Pi and `agents` together

Node 24. `agents` 0.35.x, the first that supports Pi 1.8. `@earendil-works/pi-durable`, `pi-ai`, `pi-schema` and `chord` 1.8.x.
Newer versions exist. Upgrade on a branch and a dev Durable Object first: Pi changes its stored data when it opens, and there is no way back.

## Rules

- On Neon the tables' owner stands above row-level security. So a `SECURITY DEFINER` function names the company in every statement.
- A migration that has run is never edited: write the next one. It must work with the code still running.
- After changing `src/auth.ts`, a test shows whether the `auth` tables need a new migration.
- Before using any Pi API, read `node_modules/@earendil-works/pi-durable/README.md` and `node_modules/agents/docs/harnesses/pi.md`. Never guess an API.
- A tool with a side effect saves its idempotency key with `api.memo()` before the outside call. Only a read-only tool may be `replay: "safe"` without one.
- Work for a job passes on its `correlationId`, writes its `usage` row and logs with `logJob`: `docs/usage.md`.
- Keys go in `.dev.vars` on this computer or in Worker secrets, never in a file Git tracks.
- Tests come first, use scripted model answers, and need no key.
- Ask the founder before creating a cloud resource or deploying.

## Commands

- `npm test`: every test. `npm run test:screens`: only those in a browser. `npm run typecheck`
- `npm run books`: which system holds a shop's books. `eval:edge`: `docs/edge-cases.md`. `learning`, `report`, `routing`, `feedback`: the week's numbers and words. `docs/usage.md`. `contribution`, `sensitivity`, `finance`: a month's and a year's money. `disputes`, `stripe:setup`: `docs/billing.md`
- `npm run demo`: the whole product, free, with made-up shops. `docs/demo.md`
- `npm run setup`, `migrate`, `check:deploy`, `check:walls`: `docs/deploy.md`
- `npm run delete:conversation`, `delete:company`, `export:company`, `retention`, `expire:conversations`: `docs/deletion.md`
- `npm run stop -- stop all`: stop new work for everyone, now. `trace`, `service-levels`, `status`, `check:restore`, `load`: `docs/service-levels.md`, `docs/runbook.md`
- `npm run rules`, `knowledge`: load the rules `ksor build` admitted, and make them searchable
- `npm run eval:tools`, `eval:connector`, `gate:connector`: do people's questions reach the right tool? `evals/README.md`. `npm run eval`: two models: `lab/README.md`. `eval:privacy`, `record:retrieval`: `docs/privacy-filter-eval.md`, step 32's notes

Tests swap the model and the tool's kill switch in `test/worker.ts`. The worker code itself is the real one.
