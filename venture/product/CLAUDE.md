# CloseBook product

The one codebase the company runs. Company rules: `venture/CLAUDE.md`. What to build now: `spec.md`.

## Versions, pinned. Move Pi and `agents` together

| Package | Version |
| --- | --- |
| Node | 24 |
| `agents` | 0.35.x, the first that supports Pi 1.8 |
| `@earendil-works/pi-durable`, `pi-ai`, `pi-schema`, `chord` | 1.8.x |
| `@openai/agents` | 0.23.x, for the step 16 comparison only |

Newer versions exist. Upgrade on a branch and a dev Durable Object first: Pi changes its stored data when it opens, and there is no way back.

## Rules

- Before using any Pi API, read `node_modules/@earendil-works/pi-durable/README.md` and `node_modules/agents/docs/harnesses/pi.md`. Never guess an API.
- A tool with a side effect saves its idempotency key with `api.memo()` before the outside call. Only a read-only tool may be `replay: "safe"` without one.
- The shop or company comes from our code, never from the model or a tool input.
- Money is counted in code, in cents, with its currency.
- Keys go in `.dev.vars` on this computer or in Worker secrets, never in a file Git tracks.
- Tests come first, use scripted model answers, and need no key.
- Ask the founder before creating a cloud resource or deploying.
- Never set `LAB` on a deployed Worker. That door has no sign-in.

## Commands

- `npm test`: every test, in the Workers runtime
- `npm run typecheck`
- `npm run eval`: two models side by side; see `eval/README.md`

Tests swap the model and the tool's kill switch in `test/worker.ts`. The worker code itself is the real one.
