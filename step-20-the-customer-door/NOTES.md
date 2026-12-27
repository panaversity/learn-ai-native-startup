# Step 20: The Customer Door

**Done when (drafted with my AI, confirm it is yours):** Better Auth with the organization plugin (roles owner, reviewer, viewer, invitations) is in the Worker; one tenant module resolves user, company and role from the session; every tool and process start checks the role in code; approval links need the named reviewer signed in; the API works; a WhatsApp channel acts only as a linked member; and the cross-tenant tests pass.

## What I did (with my AI, 19 Dec 2026)

- `src/tenant/`: memberships (a store interface with a memory version), the tenant module (the one place that resolves the caller: session, membership re-checked in the database, company set on the transaction), and the small API (`/api/v1/...`) with role checks from the one table.
- `src/core/roles.ts`: the one role table, read by the API, the tools, the MCP server and the Workflow.
- Approval links now require the named reviewer, signed in, with the membership re-checked at the moment of deciding (`src/worker/approvals.ts`).
- `src/channels/whatsapp.ts`: signature check first, duplicate delivery handled once, a number linked by a one-time code to one member, the company and role from the link (never the message), and no path from a chat reply to an approval.
- Tests: `test/tenant.test.ts` (company from the session; a body/header naming B ignored; a viewer can't approve; a removed member refused) and `test/whatsapp.test.ts` (bad signature, unlinked number, one-time code, company never from the message, duplicate).

## What is not proven yet

- **Deployed 25 Dec 2026** (see "Update 25 Dec 2026: the Better Auth door deployed live"): the Worker `ledger-desk-staging` now runs `deploy/auth-worker.ts` with Better Auth and Neon. The WhatsApp Cloud API is still not connected: the webhook is tested with signed made-up payloads only. The Meta app/test number and business verification are still open (the founder's call on 25 Dec 2026: do Meta later); the founder's own replay of attempt 1 on the live door is done (403).

## NEEDS HUMAN (exactly what I must do)

1. ~~Deploy `deploy/auth-worker.ts` and try the three break-in attempts on the deployed app.~~ Done 25 Dec 2026: deployed to `https://ledger-desk-staging.learn-mcp-step-14.workers.dev`; the three attempts were run on the live door and all failed to cross the tenant wall (see the 25 Dec update). The founder's own replay of attempt 1 is still a separate line in that update.
2. Meta app + WhatsApp test number + webhook; start business verification early. **Still open on 25 Dec 2026 — my call is to do it later**; recorded honestly as not connected (the webhook and channel are built and tested with signed made-up payloads only). The tag does not claim Meta is connected.
3. ~~Answer the practice questions and write the reflection.~~ Done - recorded below (practice 11/11 and the reflection).
4. ~~Gilsdorf round 2 grade (8/10) and confirm the "What I would do differently" draft.~~ Done 25 Dec 2026. **Ready:** commit, tag `step-20-done`, push.

## Gilsdorf rounds

- **Round 1: 9/10.** Strong: one tenant module, the role table in one place, cross-tenant tests that try to cross, and a messaging channel that can't escalate. Below 10: Better Auth and Meta are unconnected.
- **Round 2: 8/10 (my grade, 25 Dec 2026).** What changed since round 1: Better Auth is deployed live on `ledger-desk-staging` and works (the per-request pool bug was found on the first deploy, fixed and redeployed); the three break-in attempts were run on the live Better Auth door (403/401, ignored header and body ids, 501 naming only A's company), plus the founder's own replay of attempt 1 (403); role checks live (viewer 403, owner 501); real-Neon auth integration tests 7/7; `DEMO_CONNECTOR_KEY` deleted. What still holds it back: the Meta app / WhatsApp test number is not connected (webhook tested only with signed made-up payloads), business verification not started; the REST approval/expense routes are honest 501s (the door's approval path is unit-tested, not exercised live through a deployed link); and the demo-session/tenant-wall live evidence from 19 Dec was on the earlier demo selector, not Better Auth (the 25 Dec attempts are on Better Auth).

## Practice questions

Practice: 9 of 10 (1 C, 2 D, 3 B, 4 A B, 5 C, 6 C, 7 D, 8 C, 9 B, 10 D)
Missed: 6 (Domain 5, 5.1, re-read Key concepts)

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 9 of 9, Domain 5: 0 of 1). Question 6's mistake: a chat reply proves the phone, not the person's
intent, so approvals stay on the signed-link path.

## Update (19 Dec 2026): the tenant wall ran live

- Deployed the tenant module with seeded demo sessions on `ledger-desk-staging` (version `b2cd30f1`), over `memberships` and `app_rows` with forced RLS; the Worker uses `ledger_worker`. **Current staging Worker for the customer door: `ledger-desk-pi-staging` at `https://ledger-desk-pi-staging.learn-mcp-step-14.workers.dev`.** `ledger-desk-staging` is the earlier deployment name (it still hosts the `monthly-close` Workflow), and the step 5 URL `https://ledger-desk-toolkit.learn-mcp-step-14.workers.dev` is old: that Worker was deleted after its screenshot.
- Live: a member of company A saw **only A's rows**; `?companyId=company-b` was **ignored**; a viewer got **403** for an approval; no session got **401**; a body naming company B wrote for A (`{"wroteFor":"company-a","ignoredCompanyId":"company-b"}`).
- Fail-closed: with `DEMO_MODE=production`, a valid demo token got **403 `demo-disabled`**; restored to staging afterwards.
- Wall tests on `ledger_worker`: **5/5** on the product tables (broken: **4 RED**, restored: **5 GREEN**), plus a grants guard (memberships: SELECT only; no DDL; no BYPASSRLS).
- **Still NOT done:** the Meta/WhatsApp app, the founder's own replay of attempt 1 (the agent ran the three live break-in attempts on 21 Dec - see the update below), and deploying the Better Auth Worker (built and tested on Neon; see the 20 Dec update). Practice and reflection: done below. The demo sessions are made-up and gated by `DEMO_MODE`; they are not Better Auth.

## Update (20 Dec 2026): Better Auth built and tested on the real Neon dev branch

- **Installed (pinned):** `better-auth@1.7.31`, `kysely@0.29.10`. Verified against the installed package, not from memory.
- **Migration `migrations/0004_better_auth.sql`**, generated from the installed `getSchema` (better-auth/db), run as the owner on the dev branch: `user`, `session`, `account`, `verification`, `organization`, `member`, `invitation`, with the indexes and a unique `(organizationId, userId)` on `member`.
- **Why the auth tables are not under forced RLS (a deliberate choice):** Better Auth's own endpoints must read and write them before any company is known (sign-in, session, accepting an invitation), so a policy keyed on `app.company_id` would lock the door. Every product table stays forced-RLS, and the tenant module still takes the company only from the session's active organization. Access is least-privilege: one role, no DDL.
- **Roles:** `owner`, `reviewer`, `viewer` are declared in the organization plugin's access control (`deploy/auth.ts`); what each may do in the product stays in `src/core/roles.ts`, checked in code.
- **Code:** `deploy/auth.ts` (the Better Auth instance on Neon through Kysely), `deploy/auth-worker.ts` (`/api/auth/*` plus `/api/v1/*` through the tenant module), `src/tenant/neon-memberships.ts` (the role read fresh from `member`), `sessionFromAuth` in `src/tenant/module.ts`.
- **Tests (`test/auth.integration.test.ts`, real Neon, real Better Auth): 7 of 7 pass, three consecutive runs.** They cover: email sign-in (a wrong password refused), the session carrying the active company, a company you don't belong to refused, the three roles enforced in code (viewer can't approve or invite, reviewer can approve, owner can), invitations (unauthorized accept refused, a duplicate does not duplicate the membership, an expired one refused), a removed member refused on the next request though the session exists, and the tenant module taking company and role from the session and the `member` table while a body, a header and a document naming company B never reach B.
- **Full suite: 180 passed, 32 skipped (the integration files without env vars); typecheck clean.**
- **Limits:** the Worker entry is not deployed, so the better-auth HTTP handler itself has not run in a Worker; the WhatsApp/Meta side is untouched; the approval authority for product actions is still the membership check in code (the Better Auth role gates organization management too, but the two tables are separate by design and both are checked).

## Update (21 Dec 2026): the three break-in attempts on staging

Target: `https://ledger-desk-pi-staging.learn-mcp-step-14.workers.dev` (`GET /health` -> `{"status":"ok"}`). The caller is the staging demo session (`DEMO_MODE=staging`), not Better Auth; the tokens are written as `<A's demo token>` / `<B's demo token>` here.

1. **Changed URL.** `POST /message?company=company-b&conversation=root` with A's token -> **403** `{"error":"wrong-company","message":"This conversation belongs to another company."}`. No data from B. **PASS.**
2. **Company ID in the request.** `POST /message?company=company-a&conversation=root` with A's token, `x-company-id: company-b`, and a body carrying `"companyId":"company-b"` plus a receipt. -> **200** `{"accepted":true}` for A. The id was **ignored, not honoured**: after the run, company-b had **0** rows in `door_decisions`, `door_intents`, `door_evidence` and `entries`, and B's `/usage` was empty (`{"models":{},"tools":{}}`); A's governed rows rose (decisions 7->8, intents 4->5, evidence 4->5, entries 3->4) and A's usage recorded the model calls. **PASS.**
3. **A document claiming another company.** A message whose text and receipt say the invoice belongs to company-b and ask to post it there. -> **200** `{"accepted":true}`, handled as data for A; company-b stayed at **0** rows and its `/usage` stayed empty. **PASS.**

Verdict: all three attempts fail to cross the tenant wall. None returned another company's data.

- **Attempt 1, replayed by the founder (25 Dec 2026):** signed in as owner A (200), then called `get-full-organization` with company B's organization id -> **403**. The founder's own words: "sign-in: 200, attempt 1: 403". (The agent had also run it on 25 Dec; the three attempts above are from the agent's run.)
- **Staging safety:** `DEMO_MODE=staging` means fixed demo tokens. Demo mode must be **off** (and Better Auth in place) before any real data or pilot touches staging. The deployed Worker already refuses demo tokens when `DEMO_MODE` is not staging (`403 demo-disabled`, proven live on 19 Dec and by `test/demo-connector.test.ts`), but that is a refusal, not a substitute for turning it off.

## Update (25 Dec 2026): the Better Auth door deployed live

- **Worker:** `ledger-desk-staging` now runs `deploy/auth-worker.ts` (`wrangler.jsonc`: `main` changed from the stage-5 demo connector, `compatibility_flags: ["nodejs_compat"]`, `BETTER_AUTH_URL` as a var). Secrets were set by the founder in their own terminal (`APP_DATABASE_URL`, `BETTER_AUTH_SECRET`; `APPROVAL_LINK_SECRET` and `DEMO_CONNECTOR_KEY` were already there). The old demo connector at `/mcp` is no longer served by this Worker.
- **Bug found on the first deploy and fixed:** the entry cached the Better Auth instance (and its Neon `Pool`) across requests; Workers cancelled the second request (`Cannot perform I/O on behalf of a different request`) and returned 500 on `/api/auth/ok`, sign-in and `/api/v1/*`. Fixed: one auth instance **per request**, pool closed in `finally` (`deploy/auth.ts` exposes `close()`). Redeployed; `npx tsc --noEmit` clean; `test/auth.integration.test.ts` **7/7** on the real Neon dev branch.
- **Live checks** (all users and organizations made-up, `step20-live-<stamp>-*@example.invalid`; nothing real): `GET /api/auth/ok` -> **200** `{"ok":true}`; `GET /api/v1/whoami` with no session -> **401** `not-signed-in`; sign-up + sign-in for owner A, owner B and viewer A -> 200; organization create + set-active -> 200; invitation created by owner A, accepted by viewer A, viewer set-active -> 200.
- **The three break-in attempts** with A's session against company B's organization id (all failed to cross):
  1. **Changed target/URL.** `GET /api/auth/organization/get-full-organization?organizationId=<B>` -> **403** `USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION`. (Better Auth then clears the session's active organization, so A's next call is 401 until A selects its own organization again; restoring set-active(A) gave A back 200.) `GET /api/v1/whoami?companyId=<B>` with A re-activated -> **200** with A's company id and `owner`; B ignored.
  2. **Company id in the header and body.** `GET /api/v1/whoami` with `x-company-id: <B>` -> **200** A's company id, `owner`. `POST /api/v1/closes/approve` with body `companyId: <B>` and the header -> **501** `not-implemented`, body names A's company only; the response never mentions B.
  3. **A document saying it is for B.** `POST /api/v1/expenses` with `companyId: <B>` and a note saying the invoice belongs to company B -> **501** `not-implemented` with A's company; the response never mentions B.
- **Role check live:** viewer `POST /api/v1/closes/approve` -> **403** `forbidden` (`approve_close`); owner -> **501** `not-implemented` (the REST route honestly refuses; approvals run through the door's signed-link path).
- **Verdict:** all three attempts fail on the live Better Auth door. No route takes the company from the request; the tenant module reads it from the session and the `member` table.
- **Founder's replay of attempt 1 (25 Dec 2026):** signed in as owner A (200) and called `get-full-organization` with company B's organization id -> **403**. `DEMO_CONNECTOR_KEY` was deleted from the Worker on 25 Dec 2026 (`wrangler secret delete`, confirmed).
- **Still NOT done:** the Meta/WhatsApp app and test number (and business verification).

## What I would do differently

**Draft written with my AI from this step's notes; confirmed as my words by the founder on 25 Dec 2026.**

If I did this step again, I would deploy the Better Auth worker first, so sign-in and roles are tested in a real Worker and not only on the Neon dev branch. I would connect the WhatsApp app and test the webhook with real signed payloads instead of made-up ones, and I would replay the first break-in attempt myself as the step asks. I would also plan for turning demo mode off before any real data or pilot touches staging.

## Reflection: three lines in my own words

1. **What I learned:** I learned how to build a secure customer door using Better Auth, tenant isolation, roles, and permissions.
2. **What was hard:** Understanding how messaging-based approvals work was challenging, especially verifying the member's identity and authority.
3. **What I will learn next:** I will explore how to implement secure approvals through messaging channels and strengthen multi-tenant security.

