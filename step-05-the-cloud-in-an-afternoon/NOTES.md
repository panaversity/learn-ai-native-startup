# Step 5: The Cloud in an Afternoon

**Done when:** a billing notification is set in Cloudflare and Neon's free-plan limits are written here before anything is deployed; `ledger-desk-toolkit` is deployed with `/hello`, `/count/<company>` (one Durable Object per company) and `/rows` (Neon, forced row-level security); tests prove company A can't see company B's rows even when it asks, and that no company set means no rows, each seen failing without FORCE; `cloud.png` shows `/rows`; and every resource is deleted, as `CLEANUP.md` records.

> **Status: deployed, proven and deleted on 10 December 2026.** Claude wrote the Worker, the migration and the tests and ran them on a local Postgres 16; I ran them on my laptop and against Neon, deployed to Cloudflare, took the screenshots, and cleaned up (see the sections below).

## Cost: zero, if both accounts stay on the free plan

- **Cloudflare Workers Free:** 100,000 requests a day; Durable Objects allowed on the free plan only with the SQLite backend (that is why `wrangler.jsonc` uses `new_sqlite_classes`). Over a limit, requests fail with an error; nothing is billed. Source: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), checked 10 December 2026.
- **Neon Free:** 100 projects, 100 CU-hours per project per month, 1 GB storage per project, 10 branches. Over a limit, compute is suspended until next month; Neon says no data is deleted. Source: [Neon free plan](https://neon.com/docs/introduction/free-plan), checked 10 December 2026.
- **Billing notification (Cloudflare):** **not set, and not set before the deploy.** I first looked under Notifications and in Cloudflare's help chat; Cloudflare's alerts are under Billing → Billable Usage → Create budget alert, and budget alerts are for pay-as-you-go accounts. My account is on the free plan with no card, so it can't be billed (over a limit, requests fail). Checked 10 December 2026 with Cloudflare's dashboard assistant: the account is on the **Free plan with no paid subscriptions**, so nothing can be billed. **Budget alert page not checked:** I moved on to step 6 on 11 December 2026 without opening Billing → Billable Usage. Before step 16 (the first real deploy) I will check it and add an alert if it's offered.
- **Neon plan limits noted:** above. The project showed a 1 GB branch size limit, the Free plan's.
- **Neon project:** `ledger-desk-toolkit`, region AWS Singapore (`aws-ap-southeast-1`), Postgres 18, created 10 December 2026 by Claude through the Neon connector at my request.

## The README's prompts, one by one

**1. Start a new session.** *Asked:* read the brief and the step 4 notes, say what the step asks of each of us and which commands need permission, change nothing. *Did:* read AGENTS.md, the step README, `venture/CLAUDE.md` and step 4's NOTES. Commands that need your permission: `npm install`, `wrangler login`, `wrangler deploy`, `wrangler secret put`, and anything in the Neon SQL Editor. *Why it matters:* this step touches accounts, money and secrets, so we agree the limits before anything runs. *Say:* "I start a cloud step by listing what needs my permission."

**2. Set the notification first.** *Asked:* turn on a Cloudflare billing notification and note Neon's limits before any deploy. *Did:* looked up both free plans' limits (above). Setting the notification is yours, in your account. *Why:* a forgotten resource or a loop is where a founder's money leaks first. *Say:* "Nothing is deployed until a billing alert exists."

**3. Deploy a Worker and a Durable Object.** *Asked:* a TypeScript Worker `[venture]-toolkit` with `/hello` and `/count/<company>` on a Durable Object named `company:<company>`, run locally, ask before deploying. *Did:* `venture/toolkit/cloud-afternoon/src/index.ts` and `wrangler.jsonc` (name `ledger-desk-toolkit`, compatibility date 2026-12-09). Ran `wrangler dev`: `/count/demo-kiryana-a` went 1, 2, then `/count/demo-kiryana-b` went 1, then A went 3. The counters stayed apart. A bad id such as `a';drop` gets a 400. Not deployed. *Why the name decides:* `idFromName("company:demo-kiryana-a")` always gives the same object id, anywhere in the world, so the same name always reaches the same storage; a different name is a different object with its own storage. *Say:* "A Durable Object's name is its address, so one name per company keeps each company's state apart."

**4. Add Neon with row-level security.** *Asked:* migration for `notes(company_id, body)` with RLS enabled and forced, a policy on `current_setting('app.company_id', true)`, a worker role without BYPASSRLS, two made-up companies, and `/rows` that sets the company with `set_config(..., true)` inside one transaction; secret in `.dev.vars`. *Did:* `migrations/0001_notes.sql` (table, ENABLE, FORCE, policy, role `ledger_desk_worker`), `0002_seed_made_up_shops.sql` (Demo Kiryana A and B), `src/rows.ts` (BEGIN, set_config local, select, COMMIT), `.dev.vars.example` placeholder (`.dev.vars` is already git-ignored). Each line of the policy is commented in the migration:
- `ENABLE ROW LEVEL SECURITY`: ordinary roles only see rows a policy allows.
- `FORCE ROW LEVEL SECURITY`: the table's owner is held to the policy too.
- `USING (...)`: which rows a query can read. `WITH CHECK (...)`: which rows it can write.
- `current_setting('app.company_id', true)`: the company for this transaction; `true` means NULL, not an error, when nothing is set, and NULL never equals a company, so no rows.
- `NULLIF(..., '')`: once a session has used the setting, "unset" reads as an empty string; this turns it back into NULL.
- `set_config('app.company_id', $1, true)`: `true` means "this transaction only", so the company vanishes at COMMIT and can't leak into the next request on the same connection.

**One thing found that the README doesn't say (please read):** in Neon, roles created in the Console, and `neondb_owner`, are members of `neon_superuser`, which can carry BYPASSRLS on projects made after August 2023 ([Neon roles](https://neon.com/docs/manage/roles/)). So the worker role is created **in SQL** (roles made in SQL don't join `neon_superuser`), and a test checks the role can't bypass RLS. If that test fails for the owner on Neon, run the tests with the worker role only and write it here. *Why:* a role that bypasses RLS makes every policy meaningless. *Say:* "The policy filters by the transaction's company, and the worker's role can't switch it off."

**5. Prove the wall.** *Asked:* tests that A sees only A; A asking for B gets nothing; no company gets nothing; each seen failing without FORCE. *Did:* `test/rls.test.ts`, run as the owner and as the worker role, plus one more test (the company doesn't leak into the next transaction) and a role check. Local Postgres 16 result: **13 of 13 pass.** With `ALTER TABLE notes NO FORCE ROW LEVEL SECURITY`, the four owner tests **failed** (the owner saw both shops); the worker role's tests still passed, because ENABLE alone holds a non-owner role. With FORCE back on, 13 of 13 pass. *Why:* a test you have never seen fail proves nothing. *Say:* "I removed FORCE and watched the owner see the other shop's rows; that's how I know the test works."

**6. Deploy, check, then delete.** *Asked:* deploy, call the three routes, screenshot `/rows` as `cloud.png`; list every resource and write `CLEANUP.md`; the founder deletes each one. *Did:* `CLEANUP.md` lists all eight resources with how to delete and check each. Deploying, the screenshot and the deletions are yours (`FOUNDER-TODO.md`, step 5). *Why:* knowing how to delete is as important as knowing how to create. *Say:* "Every resource I made has a line in CLEANUP.md and a date it was deleted."

**7. Talk it through with your co-founder.** *Asked:* where each piece runs, cost at 10 and 1,000 customers, what breaks first, and you explain the policy back. *Claude's draft answers (yours to check in the conversation):*
- **Where:** the Worker and the Durable Object run in Cloudflare's data centres (the object lives in one place near where it was first used); Neon runs in the region you pick (pick the one closest to Pakistan that Neon offers, for example Singapore, and write which).
- **Cost at 10 shops:** free on both plans; a shop sending 50 messages a day is about 500 requests a day against 100,000.
- **Cost at 1,000 shops:** about 50,000 requests a day still fits Workers Free, but Neon's 100 CU-hours a month would likely run out (an always-busy database), so you'd move to Neon's paid plan. *Estimate, not measured.* Measure it in step 36.
- **What breaks first:** a new database connection per request (slow, and connection limits), then Neon's compute hours. The fix later is Neon's pooled connection string.
- **Explain the policy back:** yours to do in the session.
*Say:* "At ten shops this costs nothing; the first thing to break at a thousand is database connections, not the Worker."

**8. Improve, check and commit.** End-of-step round below. Committing, tagging `step-05-done` and pushing are yours; nothing was committed.

## On my laptop (Windows, Node v24.18.0)

- 10 December 2026: `npm install`, `npm run typecheck` (clean), `npm test`: 3 passed, 1 skipped (the RLS tests skip until the Neon connection strings are set).

## On Neon

- 10 December 2026: Claude ran both migrations as `neondb_owner` through the Neon connector (table, ENABLE and FORCE, policy, role `ledger_desk_worker` made in SQL, two made-up shops).
- **Confirmed on Neon what the note above warned about:** `neondb_owner` has `BYPASSRLS = true`, so the owner sees all 3 rows even with FORCE on and no company set. FORCE can't hold a role that bypasses RLS. `ledger_desk_worker` has `BYPASSRLS = false`. So on Neon the RLS tests run as the worker role only, and the Worker must never connect as the owner.
- **The test caught it on my laptop too:** my first Neon run used the owner's connection string by mistake. All 5 RLS tests failed, and the first one said why: `rolbypassrls: true`. The owner saw all three made-up rows with no company set. The role check is the test that stops a Worker from being wired to the wrong role. (The owner password was pasted in a chat. I chose not to reset it: this is a demo project with made-up rows only, and it is deleted at the end of this step.)
- **On Neon as `ledger_desk_worker` (10 December 2026): 8 of 8 pass** (3 company-id, 5 RLS).
- **Local Worker (`npm run dev`) against Neon:** `/hello` answered; `/rows` as `demo-kiryana-a` returned only A's notes; `/rows?company=demo-kiryana-b` as A returned `{}` (empty). The wall holds through the Worker, not only in the tests.

## Deployed

- **10 December 2026:** `npx wrangler deploy` (free plan) to `https://ledger-desk-toolkit.kiryana-ai.workers.dev` (workers.dev subdomain `kiryana-ai` registered during the deploy); `DATABASE_URL` set as a Worker secret from the worker role's string, never shown on screen.
- **Live checks:** `/hello` answered; `/count/demo-kiryana-a` returned 1; `/rows` as `demo-kiryana-a` returned A's notes. `/rows?company=demo-kiryana-b` as A returned `{}`; `/count/demo-kiryana-b` returned 1 (its own counter).
- **Honest note:** the deploy ran before any billing alert was set (see Cost, above). It stayed free: no card on the account.
- **Cleanup, 10 December 2026:** every row of `venture/toolkit/cloud-afternoon/CLEANUP.md` ticked. Neon project deleted by Claude through the connector at my request (no longer in the project list); the Worker was already gone when `npx wrangler delete` ran and `/hello` now returns Cloudflare error 1042; `.dev.vars` not on the laptop. Billing notification kept.
- **Screenshots:** `cloud.png` (A asks for B and gets `{}`; B's counter) and `cloud1.png` (`/hello`, A's counter, `/rows` as A).

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | 13 of 13 tests pass on local Postgres 16; 4 owner tests seen failing without FORCE; typecheck clean; `wrangler dev` kept two companies' counters apart. Loses points: not yet deployed or run against Neon, and `/rows` itself wasn't called locally (the Neon driver needs a Neon endpoint). |
| Safety and privacy | 9.5 | Made-up shops only; no secret in any file (`.dev.vars` ignored, placeholder committed); worker role created without BYPASSRLS and checked by a test; company ids cleaned before use; the test header is marked toolkit-only. |
| Clarity | 9 | Every policy line commented; `CLEANUP.md` has one row per resource with a check. |

## Gilsdorf round 2 (Claude, after the cloud run, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | 8 of 8 pass on Neon as the worker role; the owner run failed on the role check, as it should; local and live `/rows` return `{}` when A asks for B (`cloud.png`); every resource deleted and ticked. Loses a point: no billing alert before the deploy. |
| Safety and privacy | 9 | Made-up shops only; worker secret never on screen; `.dev.vars` ignored; the demo project, with the owner password that was pasted in chat, is deleted. Loses half a point for the pasted owner string. |
| Clarity | 9 | NOTES says what ran where and what went wrong, in order. |

Still open: the budget alert page, before step 16 (see Cost).

## Practice questions

**Score: 7 of 10.** Wrong: Q1 (Domain 4), Q3 (Domain 1), Q4 (Domain 1). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

I do keep worker and owner passwords at diffrent places that they not mixed up..

## Reflection

- **What I learned:** i learned in this step that how to build cloudflare account and deploy on it ...
- **What was hard and how I got past it:** it was hard for me because it give error again and again then i get over it now.
- **What I will learn next on my own:** next i will learn new steps and excited for it.
