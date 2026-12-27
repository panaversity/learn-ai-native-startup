# Cleanup: every resource this step made, and how to delete it

Delete them in this order, one at a time, and tick each box only when you have
checked it is gone. Commands for the Cloudflare CLI (`cf`) are marked
**unverified** because the CLI was not available where this was written: check
`cf --help` and `cf <command> --help` before you run them.

## Cloudflare (your account)

- [x] **Worker `ledger-desk-toolkit`** (the deployed code) - deleted 19 Dec 2026 with `npx cf workers delete ledger-desk-toolkit --force`. Checked: `cf workers list` no longer shows it, and the deployed URL answers 404.
- [x] **Durable Object namespace `Counter`** (and its SQLite storage) - deleted with the Worker (the CLI deletes namespaces implemented by a deleted Worker).
- [x] **Worker secret `APP_DATABASE_URL`** - went with the Worker.
- [ ] **Local build state**: the `.wrangler/` or `.cloudflare/` folder in this project (git-ignored) - kept for now, local only.
- **Kept on purpose:** the account-level budget alert `Budget alert 50 USD` (created 19 Dec 2026 before the first deploy, `npx cf alerting policies create --alert-type billing_budget_alert ... --filters-total-spend-dollars 50`). It protects every later step, so it is not deleted.

## Neon (your account)

- [ ] **The table, policy and role** (only if you used your main dev branch): connect with psql and run
  `drop table if exists notes; drop role if exists ledger_worker;`
- [ ] **Or the whole short-lived branch**, if you made one for this step: delete it in the Neon console (Branches → Delete). This is the cleaner option.
- [ ] **The Neon project**, only if it exists for this step alone. If later steps will use it, keep it and delete just the branch.

## Local files

- [ ] `.dev.vars` (holds the real connection string). Deleting it is the local cleanup; the copy in Git is only `.dev.vars.example`.
- [ ] `node_modules/` and `package-lock.json` only if you also delete the project.

## After cleanup

- [x] Nothing named `ledger-desk-toolkit` remains in Cloudflare (checked 19 Dec 2026: 404 and absent from the Worker list).
- [ ] Nothing named `notes` or `ledger_worker` remains in Neon - kept until grading, see below.
- [x] What was deleted is written, with the date, in `../step-05-the-cloud-in-an-afternoon/NOTES.md`.

## What was actually created (19 Dec 2026), and what stays

- **Created and deleted:** the Cloudflare Worker `ledger-desk-toolkit` (version `c0769c87`), its `Counter` Durable Object namespace with storage, and its `APP_DATABASE_URL` secret - all removed with `npx cf workers delete ledger-desk-toolkit --force`.
- **Created and kept on purpose:** the account-level budget alert at $50 (protects later steps).
- **Created earlier and kept until grading:** the `notes` table and its policy in the `ledger-desk` Neon project, the `ledger_worker` role, and the local DSNs in the git-ignored `.dev.vars` and `venture/product/.env`. The wall tests and the grants guard read them. Delete them only after grading: `drop table if exists notes; drop role if exists ledger_worker;` as the owner, and update the grants guard's intended list if the table goes.
- **Not affected:** `ledger-desk-staging` (a later stage's Worker) stays up until grading.
