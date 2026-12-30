# Learning report (step 44)

> Template filled by the co-founder on 16 Dec 2026. **Every number below is "unknown" until real shops have used a release**: no pilot shop has answered enough name guesses yet. Fill the table from `POST /admin/lessons {"action":"check"}` and the usage report (step 25), with dates.

## What was released

| Part | What | Who decided |
| --- | --- | --- |
| Typed tool | `name-tool/1` (`product/src/udhaar/name-tool.ts`): decides whether a written name is an existing customer from the shop's own answers, with no model. An alias needs 2 confirmations and no refusal; one refusal marks a pair as different people | The founder chose this activity ("17a"); the co-founder built it with tests |
| Releases | Immutable snapshots of each shop's name rules, with a manifest (tool version, counts, the experience ids they came from, why). States: candidate, canary, released, retired, rolled_back | Academy design; mechanism by the co-founder |
| Canary | About 1 assignment in 10 (a stable hash of the WhatsApp message id) uses the candidate. After 10 answered assignments it is compared with the current release on one measure fixed in advance: the share the owner corrected. Worse means an automatic rollback. Not worse means "ready", and the founder promotes it | Measure and size: the co-founder's default, for the founder to confirm |
| Manual rollback | `POST /admin/lessons {"action":"rollback", ...}`: stops a canary, or puts the previous release back | |
| Learning budget | US$0.50 per shop per month for dreaming and gating; stop after 3 runs in a row with nothing passed, until the founder resumes | The co-founder's default, for the founder to confirm |

Why lessons are not pasted into the worker's prompt: a lesson can contain a customer's name, and prompt text would go around the privacy filter (step 31). Lessons act through the typed tool's rules instead, which run in code.

## Before and after (37.5): unknown until measured

| Measure | Before (release 0, no rules) | After (first release) | Source |
| --- | --- | --- | --- |
| Verified autonomy rate: proposals the owner accepted without correcting | unknown | unknown | `experience` grouped by `release_version` |
| Name guesses the owner corrected | unknown | unknown | same |
| Model cost per assignment | unknown | unknown (the name tool adds none) | usage report |
| Learning cost per month (dreaming and gating) | 0 | unknown | `dream_runs.cost_usd` |
| Did learning pay for itself? | | unknown | founder's minutes saved (founder audit, step 42) against the learning cost |

## Tests

`product/test/learning/releases.test.ts` (11 tests): the tool's alias and refusal rules; the door proposes with the released rules and still waits for the owner's yes; about 1 in 10 to the canary; releases are immutable and appear only when rules change; automatic rollback when the canary is corrected more often; promote and one-command rollback; shop B never sees or serves shop A's releases; the budget and "three empty runs" stops.
