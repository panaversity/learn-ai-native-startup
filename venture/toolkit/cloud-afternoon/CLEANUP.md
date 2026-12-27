# Cleanup

**On 2026-12-27 the Neon project `closebook-toolkit` was made, for this step only. It must be deleted at the end. No Worker is deployed yet.** Fill in the last column when you delete each one.

| Resource | Where | How to delete it | Deleted on |
| --- | --- | --- | --- |
| Worker `closebook-toolkit`, with its Durable Object `Counter` and the secret `DATABASE_URL` | Cloudflare, Workers & Pages | `npx wrangler delete` in this folder, then check that it is gone from the dashboard. This removes the counters too | |
| Neon toolkit database, with `notes` and the role `app_worker` | Neon console | If the project was made only for this step, delete the project. Otherwise run `DROP TABLE notes; DROP ROLE app_worker;` | |
| `.dev.vars` | This folder, on your computer | Delete the file | |

Keep the billing notification.
