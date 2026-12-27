# Deploy checklist

Drafted with my AI (20 Dec 2026). **Not run yet**: it needs my Cloudflare and Neon accounts.
The agent runs each command; I approve it and ask what it does. A secret value is the one
exception: I run the `secrets update` command myself and paste the value.

## Names

- Staging Worker: `ledger-desk-staging`, on Neon's `dev` branch.
- Production Worker: `ledger-desk-prod`, on Neon's `production` branch.
- Every change goes to staging first; production only after staging passes.

## Before every deploy

- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes (all keyless tests, including the cross-tenant suite).
- [ ] `npm audit` shows no unaccepted high or critical vulnerability.
- [ ] The diff holds no secret, no real person's details and no customer data.
- [ ] Migrations are ready: they are additive, or tested on a Neon branch from production
      first (a table in use is never changed blind).
- [ ] Security documents are current: if this change touches data, access, AI providers or
      retention, update `venture/docs/security/` (the security page, the subprocessor list and
      the questionnaire) and note what changed in the step's `NOTES.md`.

## Staging

- [ ] `npx wrangler deploy --env staging` (the agent runs it; I approve).
- [ ] Secrets present (I run each): `cf workers secrets update <NAME> --env staging` for
      `APPROVAL_LINK_SECRET`, `CONFIRMATION_SECRET`, `DEMO_CONNECTOR_KEY`, the Better Auth
      secret, the database URL.
- [ ] Apply migrations on the `dev` branch.
- [ ] Smoke test: `/health`; an MCP `initialize`; one read tool; one write tool with a made-up
      company; the cross-tenant suite against staging with test users.
- [ ] Record what changed and the staging version id in this step's `NOTES.md`.

## Production

- [ ] Staging passed, and I approve the production deploy in so many words.
- [ ] `npx wrangler deploy --env production`.
- [ ] Secrets present on production, set the same way.
- [ ] Migrations on the `production` branch (taken during a quiet moment; a Neon branch from
      production tested them first).
- [ ] Smoke test with a made-up company only; then one real pilot action, watched.
- [ ] Rollback ready: the previous Worker version's id is recorded here before deploying.

## After

- [ ] Read the bill after the first day (`wrangler tail` and the Cloudflare dashboard).
- [ ] Note the cost and anything unexpected.

## Status

- Staging: deployed earlier for the demo connector, not for this version.
- Production: never deployed.
- Rollback id: to record on the first deploy.
