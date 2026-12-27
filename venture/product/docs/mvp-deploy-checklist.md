# MVP Deploy Checklist (real slice)

## What is already in code

- `venture/product` tests pass locally (Vitest): 569 passed, 49 skipped (as last run).
- Worker entry: `deploy/stage5-worker.ts` (routes `/mcp`, demo connector auth, tenant-bound caller, read-only tool filter, logging).
- Durable Objects/workflow bindings in `wrangler.jsonc` (`ConversationDO`, `CoordinatorDO`, `MonthlyClose`).
- Tenant isolation/auth/MCP code and tests exist under `src/tenant`, `src/mcp`, `src/worker`, `test/`.

## Before deploy (founder does)

1. Confirm Cloudflare login: `npx wrangler whoami` (run in your terminal).
2. Confirm Neon branch/DB URL exists for staging (do not paste secrets into chat).
3. Set secrets locally (run yourself, paste value in terminal):
   - `npx wrangler secret put APP_DATABASE_URL`
   - `npx wrangler secret put DEMO_CONNECTOR_KEY`
4. If using real auth/WhatsApp flows, also set required secrets per `deploy/README.md`.

## Deploy

From `venture/product`:

```powershell
npx wrangler deploy
```

## Verify after deploy

- `POST /mcp` without key returns 401/unauthorized.
- `POST /mcp` with valid `DEMO_CONNECTOR_KEY` + staging mode returns MCP response.
- Read-only tools only (write tools blocked).
- Logs contain company/tool/correlation id, not sensitive contents.

## Evidence to save (no secrets)

- Deployment URL
- Screenshot/output of successful deploy
- Screenshot/output of MCP initialize/tools/list response (redact secrets)
- Test run output
