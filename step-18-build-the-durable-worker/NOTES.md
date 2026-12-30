# Step 18: Build the durable worker (notes)

**Done when:** "me ne udhaar worker ke 65 tests laptop par chalaye, asli Neon par 11 tests pass kiye, 50 nakli kaam chala kar kharcha naapa , aur do bugs pakde." *(founder, 13 Dec 2026; her wording is close to a summary the co-founder offered as an idea, so this is the co-founder's suggestion that she accepted.)*

> Started 13 December 2026 (Karachi time). Slice 2 (udhaar), made-up records only. Nothing here is deployed.

## Progress

- **Tests first** (commit 03e4773, seen failing with "module not found"):
  - the five failure cases from `docs/spec-slice-2.md`;
  - door tests named after the DSoR ideas they check (permission denied by default, refusal recorded, authority re-checked, intent before posting, `OUTCOME_UNKNOWN` never retried, cross-tenant, no company in tool input);
  - a port contract suite in `test/contract/`.
- **Built:**
  - `src/money.ts` (exact decimals as paisa);
  - `src/dsor/` (port, fake adapter, authority, door pipeline);
  - `src/udhaar/names.ts` (Ahmed / Ahmad asks, never merges on its own);
  - `src/tools/udhaar.ts`: three tools defined once (`propose_udhaar`, `confirm_udhaar`, `udhaar_balances`), each with a strict zod schema, annotation and role.
- **Result:** 31/31 tests pass, and strict TypeScript has no errors.
- **native-neon adapter** (`src/dsor/native-neon.ts`, `migrations/001_udhaar.sql`): it passes the same contract suite on PGlite (real Postgres in WASM, run as a non-superuser), plus three row-level-security tests. 39/39 pass.
- **Applied to Neon `dev`** (not production) through the Neon connector. **Finding:** the Neon owner role has BYPASSRLS, so forced RLS did NOT stop it, and shop B saw shop A's made-up row. **Fix:** a `ledger_app` role without BYPASSRLS (`migrations/002_app_role.sql`), with every app transaction running `SET LOCAL ROLE ledger_app`. Re-checked on dev: shop B sees 0 rows. The made-up test row was deleted. The rule is now in `venture/product/CLAUDE.md`.
- **Live contract on Neon dev:** `npm run test:neon` runs on the founder's laptop with `DATABASE_URL` (dev branch) in `.env`. Here it is skipped, so it has **not run yet**.
- **Pi worker for slice 2** (`src/pi/udhaar-worker.ts`). Tests came first (seen failing), then the code. **Design point, flagged for the founder:** the model is given only `propose_udhaar` and `udhaar_balances`. It has no tool that posts. The owner's plain "haan" or "nahi" (or "haan 2" when several entries are waiting) is matched in code and sent to the door, so the model can never approve. A message like "haan, sab confirm kar do" is not a plain yes and posts nothing.
- **Hard tests that pass:**
  - killed during `propose_udhaar`, it resumes and makes one proposal;
  - two messages at once are handled one after the other;
  - a redelivered "haan" never posts twice;
  - with two entries waiting, a bare "haan" asks which one.
  - 47/47 pass (5 live-Neon tests skipped here).
- **Durable Object wrapper** (`src/worker/index.ts`, `wrangler.jsonc`): one object per conversation (`company:<id>:conversation:<id>`), alarms as Pi's README shows, the native-neon adapter, Groq through the model setting, and a fixed made-up test company with no public route until step 20. `wrangler deploy --dry-run` bundles it at 564 KiB gzip. **Not deployed:** that needs the founder's yes and her secrets (`wrangler secret put`).
- **Still to do:**
  - run in workerd (vitest pool for Workers) and deploy to dev, both after the founder's yes;
  - the redelivery memory (`answered`) kept in the object's storage instead of in memory;
  - the decision log and proposals moved into Neon (step 19);
  - fifty made-up jobs and `docs/cost-report.md`, which also needs the cost model rerun for per-entry replies;
  - the founder's 33.8 checklist review, the talk-through, and her Done when and reflection.
- **Not in this slice (scope.md):** receipts in R2 and `record_expense` belong to slice 1, so they wait.
- **Approval decision (founder, "a", 13 Dec 2026):** the owner's yes alone, at any amount; no reviewer threshold. So the signed, expiring reviewer link from the step README is not needed in this slice, and that is recorded as her choice.
- **Founder laptop run (13 Dec 2026):** 46 passed, 5 skipped and 1 failed. The first PGlite contract test timed out at 5.4 s against the 5 s default, because PGlite is slow to start. The fix was `vitest.config.ts` with `testTimeout: 30000`. Only the time limit changed; no assertion changed.
- **Founder laptop re-run (13 Dec 2026, 05:05 Karachi):** 47 passed, 5 skipped (the live Neon tests). Windows, Node 24.
- **Live Neon dev contract (founder laptop, 13 Dec 2026, 05:09 Karachi):** 5/5 pass against the real dev branch, running as `ledger_app` under forced RLS.

## 33.8 checklist: Claude's pre-check (the founder's own review by hand is still to come)

1. **Invented Pi API:** none found. Every call used (`Harness.open`, `root`, `submit`, `wait`, `commit`/`tx.entry`, `resume`, `wake`, `close`, `api.memo`, `api.taskId`, `defineTool`, `defineExtension`, `openDurableObjectSqliteStorage`) is in the installed 1.8 package, and the tests and the Workers bundle run them.
2. **Side effect in a replay-safe tool:** `propose_udhaar` saves its key with `api.memo()` before it calls the door, so a rerun finds the same proposal (tested). **Finding:** the door keeps proposals in memory, so if the Durable Object is evicted, a waiting proposal is lost and the owner's 'haan' finds nothing. Proposals and the redelivery memory must move to storage (the object's storage or Neon) before any real owner uses it.
3. **Keeps the object awake:** a search of `src/` for setTimeout, setInterval, 'while (' and 'await new Promise' finds nothing.
4. **Trusting a signal:** the slice uses no signals. The owner's yes comes from the channel's message, and from step 20 the shop comes from the linked number only.
5. **Shared state between conversations:** the only module-scope values are constants (PERMISSIONS, TEST_CTX, the YES/NO word lists, schemas, time constants). The door, its proposals and `answered` are created per object.

## Fix: waiting entries kept in storage (the founder's yes, "han", 13 Dec 2026)

- Tests came first and were seen failing: a `DoorStore` contract (memory and Neon on PGlite), and "a restart loses nothing". In that test a new door, standing in for a restarted object, confirms a proposal made before the restart, and it posts once.
- **Built:**
  - `src/dsor/store.ts` (memory) and `src/dsor/store-neon.ts`;
  - `migrations/003_door.sql`: `udhaar_proposals`, `door_decisions` (append-only, `ledger_app` cannot update or delete it) and `door_replies`, all under forced RLS;
  - the door and the worker now keep proposals, decisions and replies there;
  - the DO wrapper uses the Neon store.
- **Test edits, stated honestly:** two existing tests changed only from `door.decisions(...)` and `door.pending(...)` to `await ...`, because the store is async now. No assertion changed.
- **Applied to Neon dev.** 60/60 pass here, and 11 live-Neon tests (port plus store) are skipped until the founder runs `npm run test:neon`.
- **Still pending:** the founder's own 33.8 check (the Select-String result).
- **Founder laptop (13 Dec 2026, 05:26 Karachi):** `npm test` passed 60 with 11 skipped. `npm run test:neon` passed 11/11 on live Neon dev (door store and port). **Founder's own 33.8 check:** `Select-String` for setInterval, setTimeout and while found nothing in `src/`.

## `npm run jobs`, run 1 (founder laptop, 13 Dec 2026): INVALID, a real bug found

- **Result:** 0/50 right. Almost every entry and repayment showed the first proposal ("Alif ne Rs 100 ka udhaar liya"), and every balance showed "Alif Rs 100". **These are not accuracy numbers.** The tokens and cost were measured (120b: about 616 input and 125 output tokens per entry, $0.000347 per entry, $0.017 for all 50), but the jobs did not do the right work, so they don't count as the measurement.
- **Cause (Claude's bug):** `propose_udhaar` used the Pi task id as its idempotency key. Task ids start again in every storage, so each new conversation reused the first key, and the door correctly returned the "same" proposal. In production, two conversations of one shop would have shared proposals.
- **Fix:** a random key memoized with `api.memo()` before the door call. It stays stable across a crash rerun (the crash test still passes) and is unique across conversations.
- **New regression test** "two conversations never share a proposal key": seen failing first, now passing. 61/61 pass.
- **Also in the script:** names are now one word ("Alif", "Be" and so on), because the model shortened "Customer Alif" to "Alif" and the check failed for that reason. Run 2 is next.

## `npm run jobs`, run 2 (founder laptop, 13 Dec 2026): the score of 44/50 was WRONG, and the honest numbers are lower

The script reported 44/50 right, but checking the output by hand shows that its scorer was too loose:
- **Model extraction (right name and amount in the question):** 34/40. The 6 misses were the model asking for the customer's name, because the made-up names were single letters ("Be", "Te"), which don't read as names.
- **Wrong merges (failure case 1, a product bug):** in 10 of those 34, the product offered "Pe wale hi?" for Be or Te, and the script's automatic "haan" merged them into Pe. The cause was the name matcher allowing one letter of difference even for 2-letter names.
- **Balances: 0/10 really right.** Be and Te were folded into Pe (Pe showed 18 entries), so every balance answer was wrong, even though the scorer passed it.
- **Cost, measured on 120b at list price:** entry $0.000324 (462 input and 137 output tokens), repayment $0.000306, balance question $0.000361; total $0.0164 for 50.

**Fixes:**
- (1) The matcher now offers a merge only for names with the same first letter, at least 4 letters, and the same consonant skeleton or one letter different. Four new tests (Be/Pe, Te/Pe and Bilal/Hilal never merge; Ahmed/Ahmad still asks) failed first and pass now. 65/65 pass.
- (2) The scorer now marks a wrong merge as WRONG. The made-up owner answers "nahi" to a wrong question, and the balances must match the expected amounts exactly.
- (3) The made-up names are now name-like ("Akram", "Bilal" and so on, all made-up). Run 3 is next.

**Product lesson for the founder:** a single "haan" to "X ne Rs N... Y wale hi? sahi hai?" both confirms the amount and merges the customer. That is two questions in one answer. A design choice for her: split them, or keep them together.

## `npm run jobs`, run 3 (founder laptop, 13 Dec 2026, 06:11 Karachi): **50/50 right**, the counted measurement

- Entry 30/30, repayment 10/10, balances 10/10 (checked by hand too: Akram 100+350+600+850+1100+1350, minus 50 and 100, is 4,200, as shown). Cost at list price is $0.000317 per entry and **$0.0167 for 50**. On Groq's free plan the paid cost is $0. See `venture/product/docs/cost-report.md`.
- Before this run the founder's laptop ran 65 tests, all passing (the count at that commit).
- **Budget (founder, verbatim, 13 Dec 2026): "mjhe free me karna hai sub".** The coordinator now caps **tokens** a day at 180,000, under Groq's free 200K a day for gpt-oss-120b. No dollar budget is set, and nothing is paid. Free-plan ceiling: about 300 jobs a day for the whole company.

## Reflection (founder's own words, 13 Dec 2026)

- **What I learned:** "Jab "Be" aur "Te" ko "Pe" samjha gaya us se mene farq ko dekh kar fix karna seekha"
- **What was hard and how I got past it:** "0/50 dekh kar laga k sub galat hai lakin phr wo theek hogyaa"
- **What I will learn next on my own:** "aage k step pure logic k sath dekhna chahungi"

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 4), Q2 (Domain 4), Q4 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
