# Cleanup: every resource step 5 makes, and how to delete it

> Prepared by Claude at the founder's request. Everything below was created on 10 December 2026. The Neon project was created and deleted by Claude through the founder's Neon connector, at her request; the Cloudflare rows are deleted by the founder with `npx wrangler delete`.

| # | Resource | Where | Created on | How to delete | Deleted on (founder ticks) |
|---|---|---|---|---|---|
| 1 | Worker `ledger-desk-toolkit` | Cloudflare dashboard, Workers & Pages | 2026-12-10 | In `venture/toolkit/cloud-afternoon/`: `npx wrangler delete` (asks to confirm), or dashboard → the Worker → Settings → Delete | [x] 2026-12-10: already gone when `npx wrangler delete` ran ("This Worker does not exist on your account", code 10007); `/hello` now returns Cloudflare error 1042 | |
| 2 | Durable Object class `CompanyCounter` and its stored counters | Inside the Worker | 2026-12-10 | Deleted with the Worker in row 1. Check: dashboard → Storage & Databases → Durable Objects no longer lists `CompanyCounter` | [x] 2026-12-10 (with the Worker) | |
| 3 | Worker secret `DATABASE_URL` | Inside the Worker | 2026-12-10 | Deleted with the Worker. (On its own: `npx wrangler secret delete DATABASE_URL`) | [x] 2026-12-10 (with the Worker) | |
| 4 | Neon role `ledger_desk_worker` | Neon project, SQL Editor | 2026-12-10 | `DROP OWNED BY ledger_desk_worker; DROP ROLE ledger_desk_worker;` (or delete the whole project, row 6) | [x] 2026-12-10 (with the project, row 6) |
| 5 | Neon table `notes` (made-up rows only) | Neon project | 2026-12-10 | `DROP TABLE notes;` (or row 6) | [x] 2026-12-10 (with the project, row 6) |
| 6 | Neon project `ledger-desk-toolkit` (only if you made a project just for this step) | Neon console → Project settings → Delete project | 2026-12-10 | Deleting the project removes rows 4 and 5 too | [x] 2026-12-10, by Claude via the Neon connector at the founder's request; checked: the project list no longer shows it |
| 7 | Local `.dev.vars` with the connection string | Your laptop only (git-ignored) | 2026-12-10 | Delete the file: `Remove-Item .dev.vars` | [x] 2026-12-10: not found on the laptop when checked | |
| 8 | Cloudflare budget alert | Billing → Billable Usage | not created yet (free plan, no card; see step 5 NOTES) | **Keep it** once made. It protects every later step. | keep |

## How to check each one is gone

- `npx wrangler deployments list` → should say the Worker does not exist.
- `https://ledger-desk-toolkit.<your-subdomain>.workers.dev/hello` → should no longer answer.
- In Neon SQL Editor: `SELECT rolname FROM pg_roles WHERE rolname = 'ledger_desk_worker';` → 0 rows; `\dt notes` → no table.
