# Deploy: the shells that need your accounts

Everything in `src/` runs and is tested without an account. The files below are the Cloudflare,
Pi Durable, Better Auth and MCP transport shells. They are **not written** here, because they cannot be
verified without the real packages and your accounts, and a guessed API is worse than none. Each is
NEEDS HUMAN, with the exact command to start it.

## What to run, in order, on your machine

1. Cloudflare CLI and the Worker
   ```bash
   npx cf --version
   npx cf init            # in venture/product; regenerate cloudflare.config.ts from the draft
   ```
   Declare the Durable Object (`Counter`-style) with `exports.durableObject({ storage: "sqlite" })` and the
   Workflow binding for `MonthlyClose`. Read `node_modules/@earendil-works/pi-durable/README.md` before
   using any Pi API.
2. Install the deploy-time packages (exact versions from `CLAUDE.md`):
   ```bash
   npm install agents@0.35 @earendil-works/pi-durable@1.8 @earendil-works/pi-ai@1.8 @openai/agents@0.23 better-auth @neondatabase/serverless @modelcontextprotocol/sdk zod
   ```
3. Neon branches (one project, `ledger-desk`): create `production` and `dev`, and a short-lived branch per test run:
   ```bash
   npx neon branches create --name dev --project-id orange-field-81305222
   npx neon branches create --name production --project-id orange-field-81305222
   ```
   Put each branch's connection string in `.dev.vars` only (never in a tracked file).
4. Better Auth: its tables in Neon (the organization plugin), email sign-in, roles owner/reviewer/viewer, invitations. The secret:
   ```bash
   npx cf workers secrets update BETTER_AUTH_SECRET
   ```
   (You run that line in your terminal and paste the value; it never enters a chat.)
5. WhatsApp Cloud API: a Meta app, the free test number, the webhook URL `/channels/whatsapp`, and the app secret:
   ```bash
   npx cf workers secrets update WHATSAPP_APP_SECRET
   ```
   Start Meta's business verification early: it takes days.
6. Deploy (only after the founder says "approved"):
   ```bash
   npx cf deploy
   ```
7. The MCP connector: add its URL as a custom connector in Claude and in ChatGPT, sign in, and save
   `claude.png` and `chatgpt.png` in `step-21-your-product-as-an-mcp-connector/`.

## What each shell must do (the contract the code already defines)

- `pi-worker.ts`: the durable AI Worker, one Durable Object per conversation named `company:<companyId>:conversation:<conversationId>`, running the Pi Durable Harness on the object's SQLite storage (`PiLedger` in `src/worker/pi-runtime.ts`), with `onWake` and an alarm. The caller is committed as a conversation document before each run; tools come from the one registry and go through the governed door. Verified in Node on the real Harness; NOT yet run as a Durable Object.
- `sdk-worker.ts`: the same conversation on `@openai/agents`, adding no durability of its own (the comparison).
- `better-auth.ts`: Better Auth with the organization plugin; the tenant module resolves user, company and role from the session, re-checked in Neon.
- `workflow.ts`: `MonthlyClose` as a Cloudflare Workflow with `waitForEvent` for the reviews; an outbox consumer on Queues; a Cron Trigger for the first working day.
- `mcp-cloudflare.ts`: `createMcpHandler` at `/mcp`, created once at module level, with Better Auth OAuth for MCP clients, calling `handleMcp` from `src/mcp/server.ts`.

The core they all call is tested: `npm test` (26 files, 188 passed, 0 skipped with the dev database wired; `tsc --noEmit` clean).
