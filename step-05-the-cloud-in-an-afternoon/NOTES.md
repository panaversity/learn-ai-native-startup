# Step 05: The Cloud in an Afternoon — Notes

**Done when:** the three routes run on Cloudflare with Neon behind them, tests prove that one company can't see another's rows, `cloud.png` shows it, and every resource is deleted again.

**Status on 2026-12-22:** built and tested on a local Worker and a local Postgres. **Not deployed**, because this needs the founder's Cloudflare and Neon accounts. Not tagged.

## What was done, and by whom

The AI developer built all of it at the founder's request, in `venture/toolkit/cloud-afternoon/`:

- a Worker, `closebook-toolkit`, with `/hello`, `/count/<company>` and `/rows`
- a Durable Object, `Counter`, one per company. The name `company:<company>` decides whose counter it is
- a Postgres table with row-level security forced on, and a Worker role that can't skip it
- `test/run-local.sh`, which starts a throwaway Postgres and runs the tests, with no account and no key

## The wall, tested

Five checks, each run as the table's owner and as the Worker's role:

| Check | With FORCE | Without FORCE, as the owner |
| --- | --- | --- |
| The role can't skip the policy | pass | pass |
| Company A sees only its own rows | pass | **fails** |
| A asks for B's rows and gets nothing | pass | **fails** |
| No company set sees nothing, even on a reused connection | pass | **fails** |
| A can't write a row for B | pass | **fails** |

10 of 10 pass. With FORCE removed, 4 fail, all as the owner. The Worker's role stays safe, because a role that doesn't own the table is always bound by the policy.

**Routes called on the local Worker:** the bakery counted 1, 2, 3 while the toy shop stayed at 1. `/rows` as the bakery gave two bakery rows; asking for the toy shop gave `[]`; no company gave `[]`.

**Tenant isolation:** met locally. The test header is for this toolkit only, because anyone can send it. From step 20 the company comes from the signed-in user.

**One thing to check on Neon:** a role made in the Neon console may be allowed to skip row-level security, and then FORCE doesn't bind it. So create `app_worker` with the SQL in `migrations/001_notes.sql`, and connect the Worker only as that role. The first test checks this.

**Checked on Neon on 2026-12-27.** The AI developer ran the migration and the made-up rows on a new project, `closebook-toolkit`, at the founder's request. `app_worker` can't skip row-level security and is a member of no other role. The console's own role, `neondb_owner`, **can** skip it: it saw all three rows with no company set, though FORCE is on. So the Worker must never connect as the owner. The founder sets `app_worker`'s password, and the AI never sees it.

**The wall failed on the first deploy (2026-12-28), and why.** On Cloudflare, the bakery saw the toy shop's row, and so did a request with no company. The table, the forced policy and `app_worker` were all right on Neon. The likely cause, still to be confirmed by a second run, is that the Worker's connection string signed in as Neon's own role, which skips the policy. Only made-up rows were exposed. The Worker now asks the database whether its role can skip row-level security, and refuses to read a row unless the answer is a clear no. Two new tests hold that, so 12 of 12 pass.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | Works locally; not proven on Cloudflare and Neon |
| Safety and isolation | 9 | 10 of 10 wall tests; no secret in Git; database errors aren't shown to the caller |
| Clarity | 9 | Each line of the policy is explained in the migration |

## Open, and only the founder can do it

- [ ] Turn on a Cloudflare billing notification **before** the first deploy. **Looked for on 2026-12-27, before any deploy, and not offered on my free account.** Cloudflare's documentation says budget alerts are for pay-as-you-go accounts only
- [x] Neon's limits on the Free plan, from its documentation on 2026-12-27: 100 compute hours, 1 GB of storage and 5 GB of traffic for each project a month. At the compute limit the project stops until the next month
- [ ] Approve the deploy, then take `cloud.png` of `/rows`
- [ ] Delete everything in `CLEANUP.md` yourself

**Decided on 2026-12-27:** deploy the toolkit on free accounts, with the billing notification first, and delete everything after the screenshot. Until then the choice was not to deploy.

## Practice questions

- Score: 10 / 10 on 2026-12-27. The answers are in `step-52-know-the-exam/exam/my-answers.md`, and the scorer there checked them.
- Domains of misses: none.

## What I would do differently

Shared tables with forced row-level security now, a database per customer later. Secrets stay in a local file or the host's secret store.

## Reflection

- What I learned: multi-tenant isolation, forced row-level security, keeping secrets out of the config and the code, and that a Worker is stateless.
- What was hard and how I got past it: that a table's owner can bypass row-level security, and that a Durable Object's name must come from the verified sign-in.
- What I will learn next on my own: cross-tenant tests, secret management, and what belongs in a Durable Object and what in the database.
