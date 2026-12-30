# Step 19: Workers delegate, Workflows execute (notes)

**Done when:** "me ne teen kaamon ke liye jagah chuni , roz ki free had rakhi, deploy kiya, aur mahine ka hisaab asli Cloudflare par shuru se aakhir tak chalaya." *(founder, 13 Dec 2026; her wording is close to a summary the co-founder offered as an idea, so this is the co-founder's suggestion that she accepted.)*

> Started 13 December 2026, while run 3 of `npm run jobs` (step 18) ran on the founder's laptop. Made-up data only.

## Mechanism for each job (the founder decides first)

The founder's picks, verbatim: **"1a, 2a, 3d"** (13 Dec 2026).
- 1. One entry and its yes: **(a)** in the worker's conversation (Durable Object).
- 2. Month-end udhaar close: **(a)** in the worker's conversation.
- 3. Morning reminder: **(d)** a Cron Trigger that starts a Workflow.

Claude argued against 2-a (two doors could start the close twice; waiting days for the owner; no record of each step). **She changed 2 to (d): "2d"**, so a Cron at month end starts a Workflow. This is recorded as the co-founder's suggestion she accepted. Her reason, verbatim: "hisaab do baar band ho sakta hai." (This is Claude's point 1.)

## Progress

- **Case file (SSoR)**, built whatever she chooses. Tests came first and were seen failing (commit before the code).
  - `src/ssor/case-file.ts` (memory) and `case-file-neon.ts`, with `migrations/004_case_file.sql` (`matters`, `case_records`), applied to Neon dev.
  - Origins are assigned by the code from the source: `observed()` for DSoR evidence by ID, `confirmedByPerson()`, `reported()`, `inferred()`. A writer can't pass an origin.
  - Two times on each record: `valid_at`, and `recorded_at` set by the database.
  - Corrections supersede. Decisions carry what they read and the KSoR versions they relied on.
  - Append-only is **enforced by the database**: `ledger_app` has no UPDATE or DELETE, and a test proves both are refused.
  - 78/78 pass. The live-Neon contract now includes the case file (17 tests), and runs on the founder's laptop.
- **Outbox and accept-once:** tests came first and were seen failing.
  - Each posting writes one `udhaar.movement_posted` event to `outbox` **in the same transaction** (native-neon) or the same step (fake). A duplicate posting writes none. This is now in the port contract, so every adapter must do it.
  - `src/events/accept-once*.ts` runs a handler once per company, consumer and event. A handler that throws isn't marked done, so it is redelivered.
  - `migrations/005_outbox.sql` is applied to Neon dev. 86/86 pass, with 18 live-Neon tests for the founder's laptop.
- **Month-end close** (`src/process/udhaar-close.ts`): tests came first and were seen failing.
  - It has a stable id `company:<id>:close:<yyyy-mm>`, and it runs only on the last day of the month in Karachi time.
  - Steps: read balances (through the door as a read-only `system` role, which can never propose or confirm); record them as *observed*, with the DSoR evidence by id; record the decision **before** sending; send the summary, idempotent by key; wait for the owner's check (3 days, Claude's default); re-check that the sender is the owner; then record *confirmed* and send the report.
  - Tested:
    - a crash after sending never sends twice;
    - a "nahi" stops it;
    - no answer is recorded and sends no report;
    - an event naming someone who isn't the owner is refused.
  - 93/93 pass.
- **Morning reminder** (`src/process/morning-reminder.ts`): a stable id per shop and Karachi day, and one reminder however often it reruns. **Owner messages** (`owner_messages`, `migrations/006`): kept once per key until the WhatsApp door (step 20) sends them. Both are applied to Neon dev.
- **Wired in the Worker:**
  - the `UdhaarClose` and `MorningReminder` Workflow classes;
  - two Cron Triggers (18:00 UTC is 11 PM Karachi, and the close starts only on the last day of the month; 03:00 UTC is 8 AM Karachi for the reminder);
  - a start helper that treats "already exists" as done.
  - `wrangler deploy --dry-run` bundles it with the DO and both Workflows (569 KiB gzip). **Not deployed.** 96/96 pass.
- **Coordinator** (`src/coordinator/coordinator.ts` and the `WorkerCoordinator` DO): the day's model budget (**in tokens: 180,000 a day, under Groq's free 200K, from the founder's "mjhe free me karna hai sub"**), one lock per company and period, and a stop switch that survives a restart. The Cron checks the stop switch before it starts anything.
- **Signed web events** (`src/webhook/verify.ts`, route `POST /webhook/wallet`, a simulated wallet):
  - checked first: HMAC-SHA256 over the timestamp and body, a constant-time compare, and a 5-minute window against replay;
  - then accepted once by event id, and recorded in the case file as *observed* (the wallet is the authority on its payments);
  - the shop comes from our own account mapping, not the body;
  - it never posts a repayment by itself.
  - Tests: a forged signature, a changed body, a stale timestamp and an unsigned request are all refused.
- 102/102 pass, and the dry run bundles 2 DOs, 2 Workflows and 2 Crons. **Not deployed.**
- **Still to do (after her mechanism choice):**
  - the conversation sending the owner's 'haan' or 'nahi' to the close as the `owner-check` event (step 20 links the reply to the waiting close);
  - the Queue that carries outbox events to the consumer (its wiring depends on her choice);
  - one real run on dev (after her deploy yes), the talk-through, her Done when and reflection.
- **Workflow ids fixed before the deploy:** Cloudflare allows only letters, digits, `-` and `_` in instance ids, so `company:<id>:close:<yyyy-mm>` became `company-<id>-close-<yyyy-mm>` (the reminder too). Two test expectations changed for this platform rule; no behaviour changed.
- **`npm run seed`** puts 3 made-up entries for the made-up `test-shop-1` on Neon dev, so the dev close has something to close.
- **Deployed to dev (founder laptop, 13 Dec 2026, the founder's "han"):** `ledger-desk-dev` on workers.dev (free plan), version c78d3cfd. It has 2 DOs, 2 Workflows and Crons `0 18 * * *` and `0 3 * * *`. Startup time is 103 ms and the gzip size 570 KiB. Public routes: `/webhook/wallet` (signature required) and 404 everywhere else. Secrets, seed and the close run come next.
- **Live close run on dev (founder laptop, 13 Dec 2026, about 06:49 to 06:50 Karachi):** instance `company-test-shop-1-close-2026-12` finished as **Completed** in 24 s, last step `send report-1`. The founder started it with `npm run close -- start`, then sent `npm run close -- haan` while it waited.
  - Checked in Neon dev as `ledger_app` for `test-shop-1`. `case_records` has three rows in order: an episode (*observed*, "balances read for 2026-12", recorded by `system:close`), then a decision (*inferred*, "send the month's udhaar summary", with KSoR `[]`), then a claim (*confirmed*, "owner confirmed the 2026-12 udhaar balances", recorded by `test-owner-1`).
  - `owner_messages` has two rows. The first is the summary (`...:summary`): "2026-12 ka udhaar hisaab: Akram: Rs 700.00 Bilal: Rs 800.00". The second is the report (`...:report`).
  - `workflow.png` (a screenshot of the step history from the Cloudflare dashboard) is **pending from the founder**.

## Reflection (founder's own words, 13 Dec 2026)

- **What I learned:** "2a se 2d pe islye gai k hisaab do baar band ho sakta hai."
- **What was hard and how I got past it:** "deploy to easily hogaya asan tha"
- **What I will learn next on my own:** "agle step me iska agla part kese build kia jata hai wo hoga"

## Practice questions

**Score: 9 of 12.** Wrong: Q2 (Domain 4), Q3 (Domain 4), Q4 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
