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

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | Works locally; not proven on Cloudflare and Neon |
| Safety and isolation | 9 | 10 of 10 wall tests; no secret in Git; database errors aren't shown to the caller |
| Clarity | 9 | Each line of the policy is explained in the migration |

## Open, and only the founder can do it

- [ ] Turn on a Cloudflare billing notification **before** the first deploy, and write the date here:
- [ ] Note your Neon plan's limits here:
- [ ] Approve the deploy, then take `cloud.png` of `/rows`
- [ ] Delete everything in `CLEANUP.md` yourself
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently, and any decision you made

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
