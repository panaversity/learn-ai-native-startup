# Ledger Desk product - instructions for every session

Read this before changing anything. It is the architecture record, not a wish list: every rule here is
either a rail (breaking it can hurt a customer) or a decision with its reason.

## What this is

The one codebase of Ledger Desk: a Universal AI Application with one core and two faces - the standalone
AI Worker and the MCP connector inside Claude and ChatGPT. One Worker, one tool layer, one set of rules.

The first slice: **one outlet, one monthly bookkeeping close.**

## Pinned versions (deploy-time dependencies)

- `agents` 0.35.x (Cloudflare Workers agents)
- `@earendil-works/pi-durable` 1.8.x, `@earendil-works/pi-ai` 1.8.x (read `node_modules/@earendil-works/pi-durable/README.md` before using any Pi API; never guess an API)
- `@openai/agents` 0.23.x (the comparison foundation in step 16)
- `@modelcontextprotocol/sdk`, `@modelcontextprotocol/ext-apps`, `better-auth`, `@neondatabase/serverless`, `drizzle-orm` (installed at deploy time, not needed for the keyless tests)

These packages are deploy-time only. The code in `src/` is the product core: plain TypeScript with Zod
schemas, so every rule is testable without a key or an account. The Cloudflare, Pi, Better Auth and MCP
transport shells live in `deploy/` and are installed and verified on the founder's accounts.

## Architecture decisions (with their reasons)

| Decision | Reason | Trade-off accepted |
| --- | --- | --- |
| One core, two faces: the worker and the MCP server call the same tools in `src/tools/` | A fix or a test lands in both faces at once | A tool designed for the model must still make sense in a chat |
| One Durable Object per conversation, named `company:<companyId>:conversation:<conversationId>` | No two conversations share state; each survives a crash | More objects to operate |
| One Workflow per business process, started with the stable ID `company:<companyId>:close:<yyyy-mm>` | A second start finds the first; a restart does not close a month twice | A stuck process needs its own timeout path |
| All data access through the tenant module and the DSoR door | The company comes from the signed-in user, never from the model or input | More code per tool |
| Neon for records, with forced row-level security | The database refuses cross-company rows even for its owner | One more layer to test |
| Side effects save their idempotency key before the outside call | A crash after the call never repeats it | A key must be designed per action |
| KSoR rules only from `ksor build`-admitted documents in `venture/ksor/` | A draft never reaches the worker; every decision names its rule and version | The record must be committed to build |
| The case file (SSoR) is append-only, origins assigned by the server | The history shows how the matter got here; a writer can't raise its own trust | Corrections are new records |
| Money is an exact decimal with a currency | Floating point loses money | A small money module |

## Dependencies to avoid

- No ORM magic in the core; the door's port is explicit.
- No company or user ID in any tool input, route body or prompt. If a schema has one, it is a bug.
- No model call decides authority, arithmetic or the company.
- No second copy of a tool definition (MCP and the worker share one registry).
- No draft KSoR rule in the worker.

## Trade-offs accepted

- The core is framework-free (adapters in `deploy/`), so the Cloudflare wiring is thin and replaceable.
- Tests use in-memory stores shaped like Neon tables, with the same interfaces as the SQL adapters;
  the SQL adapters' own runs need the founder's Neon branch.

## Commands

```bash
npm install
npm test          # keyless tests, recorded answers and made-up data
npm run typecheck
```

## Where things live

- `src/core/`: roles, money, errors. `src/tenant/`: the one place that resolves who is calling.
- `src/dsor/`: the governed door, its port and adapters. `src/casefile/`: the SSoR case file.
- `src/tools/`: every tool, once. `src/worker/`: the conversation and approvals.
- `src/workflow/`: the monthly close, outbox, coordinator. `src/channels/`: WhatsApp.
- `src/mcp/`: the connector. `src/screens/`: the MCP App screens and their text answers.
- `src/tasks/`: long work as a task. `src/events/`: events to the customer's AI app.
- `src/confirmations/`: the sealed "are you sure?" before an irreversible action.
- `src/usage/`: usage rows and the weekly report. `src/import/`: a customer's records in, through the door.
- `deploy/`: Cloudflare/Pi/Better Auth/MCP transport shells.
- `docs/`: architecture, MCP tools, screens, long work, debt, sessions, cost report. `test/`: one file per area.

## Rules added after the step 28 audit (each has a test)

- An irreversible tool asks first; the sealed confirmation is bound to company, person, tool, arguments and expiry, and is claimed once.
- Ids are random: a per-instance counter collides when two Worker isolates share a store.
- The door claims its idempotency key after the controls, atomically; an unfinished claim is OUTCOME_UNKNOWN, settled by reconciliation, never success or failure.
- Usage rows take their company from the caller, never from the row.
- Two currencies are never summed into one number.

## Never

- Never commit or push (the founder does it in GitHub Desktop).
- Never put a key, a real person's details or a customer's data in a file.
- Never take the company from tool input, a document or the model.
- Never let a side effect run without its saved key and an approval when the rules demand one.
- Never show a draft rule to the model as if it were approved.
- Never report OUTCOME_UNKNOWN as success or failure.
