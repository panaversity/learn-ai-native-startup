# Step 05: The Cloud in an Afternoon

**Done when (drafted with my AI, confirm it is yours):** a Worker with `/hello`, `/count/<company>` (a Durable Object per company) and `/rows` (Neon, one transaction, tenant set once, forced row-level security) is deployed on my account after a billing notification was set; the tests prove one company cannot read another's rows even when it asks, and an unset company sees nothing; `/rows` is screenshotted as `cloud.png`; every resource is deleted and recorded in `CLEANUP.md`; the step is tagged `step-05-done`.

## What I did (with my AI, 19 Dec 2026)

Built locally in `venture/toolkit/cloud-afternoon/`:

- `SPEC.md`: the routes, the tenant rules and what the tests can and cannot prove.
- `src/app.ts`: the routes, with the company validated before it names a Durable Object, and `/rows` passing the company into one transaction.
- `src/counter.ts`: the Durable Object (one named object per company, read-then-write is safe inside one object).
- `src/neon.ts`: the real database access: a connection per call, `begin`, `set_config('app.company_id', $1, true)`, the query, `commit` or `rollback`.
- `src/index.ts`: the Worker entry that wires the routes to the Durable Object binding and the database.
- `migrations/0001_notes.sql`: the table, two made-up companies, `ENABLE` + `FORCE` row-level security, one policy with `USING` and `WITH CHECK`, and a worker role with `NOBYPASSRLS`.
- `cloudflare.config.ts`: first written as a DRAFT against an older CLI shape; superseded on 19 Dec 2026 by the config checked against the installed CLI (see "Deployed half completed" below).
- `CLEANUP.md`: every resource and how to delete it.
- Tests: `test/app.test.ts` (keyless, with a fake store), `test/migration.test.ts` (guards on the SQL), `test/rls.integration.test.ts` (real Postgres, runs only with `TEST_DATABASE_URL`).

Test results, 19 Dec 2026: **12 passed, 4 skipped**, typecheck clean. The 4 skipped are the real-database proof: no Neon branch was available.

## What is not proven yet

- The wall against **real Postgres**. The fake store proves the route passes the company correctly; it cannot prove the database enforces the policy. Run `TEST_DATABASE_URL=<short-lived branch> npm test` after the migration.
  **Update (19 Dec 2026): proven.** The Worker's role `ledger_worker` (no BYPASSRLS) now runs the four wall tests against the `ledger-desk` project: setup and cleanup on the owner connection, the assertions on the worker's. 16 of 16 tests pass, each wall test went red when its guard was broken and green when restored, and no probe table was left behind. The FORCE test was re-aimed at the policy (FORCE only affects the table's owner, not the worker).
- The failing-first demonstration (`NO FORCE` → the owner reads all rows) is written as one of the skipped tests; it has not run yet.
  **Update:** it now runs, re-aimed: a permissive policy makes the worker read every row.
- Deployment, the billing notification, `cloud.png` and cleanup: **done on 19 Dec 2026** - see the deployed section below.

## NEEDS HUMAN (exactly what I must do)

1. **Cloudflare**: ~~create the account and set a billing notification~~ - done 19 Dec 2026: the account was available and a **$50 budget alert** (`billing_budget_alert`, not `billing_usage_alert`) sends email to the account address. The usage alert needs a product slug and a product metric; `workers` was rejected and the budget alert watches total dollar spend, which is the point. Id `7de108be...`.
2. **Neon**: ~~create the project and open a branch for tests~~ - done earlier: the tests ran on the `ledger-desk` project.
3. **Run it**: ~~`cf init`, `cf dev`, deploy~~ - done 19 Dec 2026 (deployed version `c0769c87`, then deleted; see below).
4. **Cleanup**: ~~delete every resource~~ - done 19 Dec 2026, recorded in `CLEANUP.md` and below.
5. **Practice questions**: ~~answer the ten in the step README~~ - done: 10/10 closed-book.
6. **Commit, tag `step-05-done`, push** in GitHub Desktop - the tag exists; any NOTES additions made after it (the what-I-would-do-differently and reflection lines) need a commit, and a retag only if the founder wants the tag to include them.

## Gilsdorf rounds

- **Round 1: 9/10** for the local parts. Strong: strict TypeScript, the tenant is set once per transaction, the object name is validated, the SQL keeps `FORCE` and `WITH CHECK`, and the tests name what they do not prove. Below 10 because nothing has run against real Postgres, the config is a draft, and the practice questions are unanswered.
- **Round 2 (deployed half, 19 Dec 2026): 9.5/10.** The config matches the installed CLI, the Durable Object supports RPC, the Worker connects as its own role, every live check passed, and the Worker was deleted after the screenshot. Half a point off because cleanup is not total: the Neon table and role are kept for grading.

## Practice questions

Practice: 10 of 10 (1 A, 2 C, 3 B, 4 C D, 5 A, 6 B, 7 D, 8 B, 9 C, 10 A)
Missed: none

Answered on my own, closed-book (no AI help, answers not shown until the end), 19 Dec 2026.

## Update (19 Dec 2026): the wall on real Postgres

- `migrations/0001_notes.sql` was applied to the `ledger-desk` Neon project (main branch) as the owner, in one transaction.
- The Worker connects as `ledger_worker` (LOGIN, NOBYPASSRLS, NOSUPERUSER, NOCREATEDB, NOCREATEROLE; SELECT on memberships, CRUD on app_rows and notes; no DDL). The owner role has BYPASSRLS, which is why FORCE alone did not protect it.
- The four wall tests now run on real Postgres: setup and cleanup on the owner connection, the assertions on the worker's. The suite is **16/16**, and each wall test went **red when its guard was broken and green when restored**. (This supersedes round 1's note that nothing had run against real Postgres.)
- The wall on `notes`, as the worker: no company set **0 rows**, as `acme` **2 rows**, as `acme` asking for `beta` **0 rows**.
- **Still NOT done:** no Cloudflare deploy of this step's toolkit Worker, no Durable Object, no `cloud.png`, no billing notification recorded, and no CLEANUP record of deletions (nothing was created to delete except the Neon table and role, kept for grading). Practice questions and reflection: pending. **(Superseded on 19 Dec by "Deployed half completed" below: the deploy, DO, `cloud.png`, the billing alert and the Worker cleanup were all done. The remaining kept resources are listed in `CLEANUP.md`.)**

## Deployed half completed (19 Dec 2026)

- **CLI:** `cf` 1.2.0 installed in this folder (`npm install --save-dev cf`) and signed in to my account; `cf dev` runs on wrangler >= 4.163.0, also installed (`npm install --save-dev wrangler@latest`).
- **Config:** the draft was written for an older CLI shape. The current `cloudflare.config.ts` puts everything under `worker`: name `ledger-desk-toolkit`, compatibilityDate, entrypoint, `exports: { Counter: exports.durableObject({ storage: "sqlite" }) }` and `env: { APP_DATABASE_URL: bindings.secret() }`. The Worker reaches its own Durable Object through `ctx.exports.Counter` (the loopback binding), not an env binding.
- **Two fixes to the draft code:** `Counter` now `extends DurableObject` (RPC calls like `increment()` are refused otherwise), and the entry reads `APP_DATABASE_URL` (the no-BYPASSRLS role), not `DATABASE_URL`.
- **Billing:** a **$50 budget alert** was created before the first deploy.
- **Deployed:** version `c0769c87` at `https://ledger-desk-toolkit.learn-mcp-step-14.workers.dev`. The secret was supplied at first deploy from a temporary file holding only `APP_DATABASE_URL`, deleted straight after.
- **Live results:** `/hello` answered; `/count/acme` 1 then 2 and `/count/beta` 1 (counters apart); `/rows` with no company 0 rows, as acme 2 rows, as acme asking beta 0 rows.
- **`cloud.png`:** a headless-Chrome screenshot of the deployed `/rows` with `x-company-id: acme` set through the DevTools protocol (a browser cannot set a header by hand), showing acme's two rows.
- **Cleanup:** the Worker, its DO namespace and its secret were deleted (`cf workers delete ledger-desk-toolkit --force`) and the URL now answers 404. The budget alert, the Neon table and role and the local `.dev.vars` stay on purpose - recorded in `CLEANUP.md`.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would prove the wall on real Postgres from the start with two connections, setup on the owner and assertions on the worker, instead of letting the FORCE test pass for the wrong reason. I would check the draft config against the installed CLI before calling the local half done, since the draft was written for an older CLI shape. Next time I would plan the cleanup and list the resources kept on purpose, like the Neon table and role kept for grading, before deploying.

## Reflection

- What I learned: row-level security only protects me when it is forced AND the connection can't bypass it - the owner role could read everything despite the policy, while a worker role with NOBYPASSRLS was walled off. I also learned that the tenant must be set once per transaction from a verified source, and that isolation is proven by trying to cross the wall (0 rows when acme asks for beta), never by just seeing my own rows.
- What was hard and how I got past it: the FORCE test kept passing for the wrong reason, because FORCE only affects the table's owner and the owner bypasses policies anyway. Two connections (setup on the owner, assertions on the worker) and re-aiming the FORCE test at the policy fixed it: each wall test went red when its guard was broken and green when restored, 16/16.
- What I will learn next on my own: step 6, evals - a golden set, a measured score and what one call costs.
