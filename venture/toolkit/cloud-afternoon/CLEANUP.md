# Cleanup

**On 2026-12-27 the Neon project `closebook-toolkit` was made, for this step only. The founder deployed the Worker `closebook-toolkit` the same day, and `/hello` answered. Both must be deleted at the end.** Fill in the last column when you delete each one.

| Resource | Where | How to delete it | Deleted on |
| --- | --- | --- | --- |
| Worker `closebook-toolkit`, with its Durable Object `Counter` and the secret `DATABASE_URL` | Cloudflare, Workers & Pages | `npx wrangler delete` in this folder, then check that it is gone from the dashboard. This removes the counters too | 2026-12-28, by the founder. Wrangler said "Successfully deleted closebook-toolkit". It also warned that it couldn't check for containers; this Worker never had any |
| Neon toolkit database, with `notes` and the role `app_worker` | Neon console | If the project was made only for this step, delete the project. Otherwise run `DROP TABLE notes; DROP ROLE app_worker;` | |
| `.dev.vars` | This folder, on your computer | Delete the file | |

Keep the billing notification.
