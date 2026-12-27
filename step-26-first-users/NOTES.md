# Step 26: First Users

**Done when (drafted with my AI, confirm it is yours):** production is deployed on my own accounts with staging in front and secrets set, two pilot companies each have a named sponsor and a signed contract of success (redacted copies committed), onboarding is written, existing records came in through the governed door with a test that a malformed import is refused, the feedback loop is structured with no personal details in Git, and three iteration cycles are logged.

## What I did (with my AI, 20 Dec 2026)

- `src/import/statement-import.ts`: a pilot company's export is validated as a whole (strict rows, a real date, an exact decimal, a known currency) and written through the governed door in one command keyed by the file hash, with its evidence. One malformed row refuses the whole file and names the row; the same export imported twice posts once.
- Tests in `test/import/statement-import.test.ts` (4): a malformed file (a bad date, an extra field, a bad amount) is refused and posts nothing; a valid export posts with evidence; the same file twice posts once; a viewer is refused.
- `venture/product/docs/deploy.md`: the deploy checklist (tests, cross-tenant suite and audit first; staging on the dev branch; production on the production branch; secrets set by me; migrations safe on tables in use; rollback id recorded). **Not run yet.**
- `venture/docs/contract-of-success.md`: the one-page template (result in the customer's words, measures from `metrics.md`, sign-off, post-pilot price, the end verdict).
- `venture/docs/onboarding.md`: every step from invitation to the first finished job, including the connector, and what we never do (no hand edit in the database, no customer data in Git, no promise outside the slice).
- `venture/evidence/pilots/`: the rules for what may be in this folder (redacted copies only) and the weekly and iteration-log templates.

## What is not proven yet

- No pilot company exists yet, so no sponsor, no signed contract, no iteration cycle and no real weekly synthesis. I will not write those until they happen.
- Production has never been deployed.

## Review note (24 Dec 2026, pre-submission audit)

- Added the structured feedback intake module (`src/feedback/feedback.ts`, tests in `test/feedback/feedback.test.ts`, 5 tests) and its production-table migration `migrations/0013_feedback_intake.sql` (tenant-scoped feedback items: company, kind, job correlation id, short description; forced row-level security; no personal details; a description that looks like an email or phone number is refused). The migration was applied to the **Neon dev branch** (owner) on 24 Dec 2026 and verified by `venture/product/test/feedback/feedback-neon.integration.test.ts` (4 passed) and by the full suite against Neon (602 passed, 16 skipped). It is **not** applied on the production branch and not wired to an HTTP or MCP route yet; production deploy, pilots and weekly syntheses remain the founder's.

## NEEDS HUMAN (exactly what I must do)

1. Deploy to production with staging in front (`deploy.md`), approving each command; set the secrets myself.
2. Find two pilot companies, agree the contract of success with each sponsor, and save redacted copies in `venture/evidence/pilots/`.
3. Onboard them, run the weekly loop, and log at least three cycles (heard, changed, measured).
4. Practice questions; commit, tag `step-26-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 7/10.** Strong: the import is all-or-nothing, keyed, and goes through the door; the documents are ready to use. Below 10: nothing with a real customer has happened, so the step's real evidence is missing.

## Practice questions

Practice: 11 of 11 (1 C, 2 B D, 3 A, 4 D, 5 A, 6 B, 7 C, 8 D, 9 A, 10 C, 11 C)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 3 of 3, Domain 5: 1 of 1, Domain 6: 7 of 7).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would start finding two pilot companies earlier, because the step's real evidence is missing until a sponsor signs a contract of success. I would deploy to production with staging in front first, since the checklist exists but has never been run. I would then onboard the pilots and log three iteration cycles from what really happened, and not write any of it until it happens.

## Reflection

1. I learned how to run a successful customer pilot by defining clear success criteria, choosing the right sponsor, managing feedback, and measuring each iteration.
2. The hardest part was understanding how to control pilot scope while handling customer requests and keeping changes safe. I got past it by following the evidence rules and using a staging environment before production.
3. Next, I will independently explore customer onboarding, feedback-driven product development, and how to manage multiple pilot customers securely.
