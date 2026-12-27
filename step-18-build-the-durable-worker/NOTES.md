# Step 18: Build the Durable Worker

**Done when (PENDING: my confirmation):** the worker runs on Pi Durable with one Durable Object per conversation; every side effect is replay-safe with a saved key; approvals wait through a signed, expiring link; the hard tests pass (crash after posting, two messages at once, rejection, deadline); fifty jobs are priced and compared with step 13.

The sentence above was drafted with my AI. I have not yet confirmed it in my own words; when I do, I replace this line. The fifty-job part is also not met yet (see below), so the sentence describes the finish, not the current state.

## What I did (with my AI, 19-20 Dec 2026)

- `src/tools/registry.ts`: the tools defined **once** (record_expense, ask_books, get_close_status, list_open_questions, answer_question, approve_close, and the rest), each with a model-facing description, a tight Zod schema, annotations, the role from the one table, and its handler. The worker and the MCP server both call them.
- `src/dsor/`: the port (`LedgerPort`), the door's pipeline (identity, authority re-checked, rules, approval, idempotency, decision before any answer, intent before any side effect, port call, evidence; OUTCOME_UNKNOWN never success or failure), a `fake` adapter and a `native-neon` adapter, and one contract suite both must pass.
- `src/dsor/neon-stores.ts` + `migrations/0004_door_records.sql`: the door's own record in Neon (decisions, intents, evidence, idempotency, approval marks), forced row-level security, append-only by grants and triggers.
- `src/casefile/`: the SSoR - matters and append-only records with server-assigned origins, two times, corrections that supersede, decisions with the KSoR versions, and a resume from the file alone.
- `src/worker/`: the conversation state machine (queue per object, saved before a side effect, duplicate receipts, unreadable receipts, approval wait) and the signed approval links (HMAC, expiry, named reviewer, membership re-checked).
- `src/worker/pi-runtime.ts` (new, 20 Dec): the real Pi Durable integration. `PiLedger.open` opens a Harness on any Pi storage, installs one extension with every non-hidden registry tool as a Pi tool (the Zod schema is converted once to JSON Schema, so there is still one definition), and commits the caller as a conversation document (`ledger.caller`) before each run. A `beforeTool` gate blocks every ledger tool when the document's company is not the object's company. `decideApproval` claims the signed link once, records the door's approval, then posts under the conversation's own caller with the same idempotency key.
- `src/worker/instructions.ts`: the worker's instructions, versioned (`INSTRUCTIONS_VERSION`).
- `deploy/pi-worker.ts` (new, 20 Dec): the Durable Object shell, `company:<companyId>:conversation:<conversationId>`, on `openDurableObjectSqliteStorage(ctx.storage)` with `onWake` and an alarm, per the installed README. The dependency seams (`modelsFor`, `modelRef`, `toolDepsFor`, `callerFor`, `ready`, `arm`) are protected so a test entry can swap only the outer dependencies.
- `deploy/workerd-test/` (new, 20 Dec): the workerd test entry (`test-entry.ts`, a subclass of the shell with a faux model and a test port on the DO's durable storage), its `wrangler.jsonc`, and `driver.mjs`, which starts `wrangler dev` and drives the real Durable Object over HTTP.
- Tests in `test/`: crash after posting, two messages at once, rejection, expiry, duplicate, unreadable, threshold, injection, cross-tenant, contract, and `pi-harness.test.ts` (real Pi Harness, faux model, no key).

## Test results

- **20 Dec, latest full suite with the dev database wired** (`--testTimeout=30000`): **30 files, 205 passed, 8 failed** - every failure is in `test/auth.integration.test.ts` and `test/debug-auth.integration.test.ts`, the Better Auth work another process in this repo is still editing (not mine, not touched). Every other file passed, including `worker-grants`, `ksor`, `pi-harness` and `dsor`. `tsc --noEmit` clean. **Correction (24 Dec 2026):** no `test/debug-auth.integration.test.ts` exists in the tree now; the failures of that day were in the Better Auth integration work that has since been completed. The suite has grown since (557 passed, 45 skipped, 0 failed on 24 Dec 2026). The contract test suite lives in `test/dsor.test.ts` and `src/dsor/contract.ts`, not in `test/contract/`. The `deploy/workerd-test/.wrangler/` build output that had been committed with the workerd driver was deleted on 24 Dec 2026 (never commit `.wrangler/`).
- **20 Dec, `test/pi-harness.test.ts`: 10 of 10 pass** on the real Pi Durable 1.8.0 Harness (including the receipt-hash override).
- **20 Dec, workerd driver (`node deploy/workerd-test/driver.mjs`): 9 of 9 scenarios pass** on a real Durable Object in workerd.
- Earlier local runs (19-20 Dec) are superseded: 67 passed/1 skipped, then 93 passed/8 skipped, then 188 passed. The "what is not proven" list below is what those skips hid.

## Real Pi Durable harness: what is verified and what is not

**VERIFIED (real Pi Durable code, in Node):**
- The packages installed are exactly `@earendil-works/pi-durable` 1.8.0, `@earendil-works/pi-ai` 1.8.0, `agents` 0.35.1 (plus `chord` 1.8.0 and `pi-schema` 1.8.0 as direct deps).
- Every API the code uses was found in the installed package first: `Harness.open`, `harness.root({ agent: { model, instructions } })`, `submit({ requestId })`, `waitForIdle`, `commit(tx => tx.doc(...))`, `snapshot`, `signal`, `usage`, `close`, `wake`, `resume`; `defineDoc`, `defineSignal`, `defineTool`, `defineExtension`, `hook(ToolTask, { beforeTool })`; `MemoryStorage` and `openNodeSqliteStorage`.
- The 8 tests prove, on that real Harness: a turn calls the registry tool and posts through the door; a close and reopen keeps the conversation and a re-delivered message id does not run twice; a lost outside reply never posts twice; two messages are handled in arrival order; a caller from another company is refused; a tool call with a smuggled `companyId` is rejected by the strict schema; a rejected approval posts nothing and the link cannot be used twice; an expired link is refused; an approved one posts once.

**VERIFIED on workerd (a real Durable Object, 20 Dec):** `node deploy/workerd-test/driver.mjs` starts `wrangler dev` (workerd, the Durable Object runtime Cloudflare runs locally) and drives the real shell over HTTP. All 9 scenarios pass:
- a plain message is answered durably;
- a tool call runs and posts through the governed door;
- two messages at once are handled one after the other, in arrival order;
- a tool call that smuggles a `companyId` is rejected before the tool runs (strict schema), and an injected message cannot change the tenant;
- another company's token is refused (403 `wrong-company`);
- a viewer cannot record an expense;
- a rejected approval posts nothing, and the link is refused on a second use;
- an expired approval link is refused and posts nothing;
- **crash recovery:** the process was killed mid-run (after the tool posted, while the next model answer was in flight), restarted, and the conversation resumed: the user message appears once, exactly one committed `record_expense` tool result, the run finished, and the durable side effect was not repeated (the port's key is saved in DO storage before its reply).

The DO ran with SQLite storage and alarms on a real workerd process, and survived a real kill/restart. Still not tested: hibernation between requests without a process restart, and the deployed Cloudflare runtime.

**NOT verified (do not claim these):**
- ~~The deployed Cloudflare runtime (the workerd driver runs locally, `wrangler dev`).~~ Updated 20 Dec 2026: the deployed Worker `ledger-desk-pi-staging` was verified (see the deployment section above). The workerd kill/restart driver also ran locally.
- Hibernation and alarms on a real Durable Object.
- Receipt reading (unreadable/duplicate photos) at the Pi level: that logic is still in the core `Conversation` and its tests, not re-wired into the Pi shell. The Pi shell accepts a receipt's text.
- Real-model behaviour: the tests use pi-ai's faux provider (recorded answers), which is the real Harness but not a real model.

## Database verification (20 Dec)

- Applied `0002_casefile_and_approvals.sql`, `0003_usage.sql` and `0004_door_records.sql` to the dev branch (`DATABASE_URL`), as the owner.
- `test/neon-atomicity.integration.test.ts`, `test/rls.product.integration.test.ts` and `test/worker-grants.integration.test.ts` now pass.
- The grants guard found a real leak: Neon's scoped `read_write` role auto-grants DELETE/INSERT/SELECT/UPDATE on every new table. I did not loosen the guard; `0004` now revokes what the migrations did not intend and re-grants the two column-level updates. Known limit: the auto-grant can come back on the next new table, so the guard must keep running.
- The tests run against the dev branch, not a purpose-made disposable test database (the docs' safer setup). Nothing here printed a credential.

## KSoR verification (reconciled and implemented)

- **The record:** 20 of 21 files in `venture/ksor/knowledge/rules/` are `status: stable` with `ksor.approval: { by: human:founder, at: 2026-12-20... }`; the 21st is the generated `index.md`. The decision log is right and the old "none admitted" line was stale.
- **Versions:** `venture/ksor/build.lock.json` records a SHA-256 per admitted document, and all 20 match the current files (checked: 20 match, 0 changed). `scripts/generate-ksor-rules.mjs` generates `src/worker/ksor-rules.generated.ts` from it and **refuses if any rule changed since the build**, so a version is never stale or invented.
- **Loading:** `src/worker/ksor.ts` exposes only the admitted rules, renders them into the worker's prompt section (`<ksor-rules build=... as-of=...>` with `document@version` for each), and maps door actions to the rules they rely on. The door's `DecisionRow.ksorVersions` records that mapping for every decision, refusals included.
- **VERIFIED deployed (20 Dec):** a real decision in Neon (`post_entries`, allowed) carries `rule-01-entity-perspective@5b2f…`, `rule-02-source-document@8000…`, `rule-08-duplicates@2c9e…`, `rule-16-ask-uncertain@0f9b…`. The deployed worker's input tokens rose from 3,594 to 8,947, which is the rules section reaching the model.
- The action-to-rule mapping is a **draft by my AI** from the rule titles; the qualified expert must confirm it. Tests: `test/ksor.test.ts` (7), including one that re-hashes each source file and compares it with the recorded version.

## Cost measurement: prepared, one real data point, not fifty

- `scripts/price-jobs.ts` now runs the fifty jobs against the deployed worker (`LEDGER_URL`, `LEDGER_TOKEN`), four job kinds, usage from the worker's `/usage`; it refuses without a deployment and writes no report itself.
- **One measured job** on the deployed worker: 3,594 input + 164 output tokens, $0.0011445 at list price (Gemini 3.1 Flash Lite through pi's usage record). One job, not fifty, and not the dev-branch run.
- **Remaining:** fifty made-up shop-months on the dev branch, per job kind, then replace the estimated numbers in `docs/cost-report.md` and the cost model. The free-tier key's quota and the time for ~50 runs are the limits. `docs/cost-report.md` still holds the step 13 model, marked estimated; no invented measurement replaced it.

## Deployment and R2 receipts

- **Review fix (21 Dec 2026):** an approval is now bound to the exact command it authorises - a hash of the entries, kept from the first request, expiring (7 days), and consumed once. Changed entries, an unbound approval and an expired one are each refused with their own code, and each has a test (`test/dsor.test.ts`). The memory and Neon stores both implement it, and `migrations/0010_approval_binding.sql` is applied on the Neon dev branch. The full suite: 478 passed, 16 skipped, typecheck clean.
- **Review fix (22 Dec 2026):** the approval is recorded as the REVIEWER's act - the door's approve call runs as the signed-in reviewer (role re-checked), while the post keeps the owner's authority, since a reviewer may approve but not post. `test/pi-harness.test.ts` (10), `test/screens/review.test.ts` and `test/dsor.test.ts` pass: 39 in all.
- Still open from the same review: the approval link payload does not carry the command hash, and the approval page does not show the entries (it has no route yet).

- **VERIFIED, deployed (20 Dec):** `ledger-desk-pi-staging` on Cloudflare, `https://ledger-desk-pi-staging.learn-mcp-step-14.workers.dev`, version `021eff35` after the receipt-hash fix (first version `c27033fa`). Real Cloudflare runtime, real Durable Object, SQLite storage, alarm handler, Neon dev branch.
  - `GET /health` → `{"status":"ok"}`.
  - Tenant isolation: a `company-b` conversation with a `company-a` token → **403**.
  - A real model call (Gemini) ran: usage `google/gemini-3.1-flash-lite` 3,594 input / 164 output tokens, $0.0011445 at list price (pi's `UsageDoc`).
  - The model called `record_expense`; the door wrote a decision, an intent, evidence and an idempotency row to Neon, and one `entries` row (all counted in the database).
  - Approval: a second expense over the threshold was refused `approval-required`; the signed link posted it once (`{"status":"posted","outcome":"committed"}`) and a second use was refused `already-used`. `door_approvals` and `approvals` each hold the row.
  - **Bug found and fixed by this test:** the model had been supplying `receiptSha256` itself, so the approval intent id did not match the real receipt. The host now records the receipt's true hash in a conversation document and a `beforeTool` hook overwrites the model's value; a Node test covers it.
- **BLOCKED, R2 (confirmed 21 Dec):** the founder has no payment card, and R2's activation form requires one even at $0/month, so R2 cannot be enabled for now. The code stores a receipt under `company:<companyId>:receipts:<sha256>` when a `RECEIPTS` binding exists. When a card exists:
  1. Enable R2 on the Cloudflare account (dashboard → R2).
  2. `npx wrangler r2 bucket create ledger-desk-receipts`
  3. Uncomment the `r2_buckets` line in `wrangler.pi.jsonc`.
  4. `npx wrangler deploy --config wrangler.pi.jsonc`
  5. Send a message with a receipt, then `npx wrangler r2 object get ledger-desk-receipts/company:company-a:receipts:<sha256>`.
  No receipt is in R2 today, and nothing here claims one is.
- Not run on the deployment: hibernation, an expired link (covered on workerd), a killed-process recovery (covered on workerd), and the fifty-job measurement.

## Five Mistakes of 33.8: my own check (PENDING: mine)

My AI fixed the local findings on 20 Dec; that is not me checking. I go through these five by hand and write what I find:

1. [ ] **Invented API.** Read every Pi call in `src/worker/pi-runtime.ts` and `deploy/pi-worker.ts`, and find its definition under `node_modules/@earendil-works/pi-durable/dist/`. A call with no line is invented and I remove it. (The APIs were checked when written; I re-check myself.)
2. [ ] **Lost work on a crash.** Confirm that each turn and tool result is saved by the Harness before the next step, and that nothing important lives only in memory in the DO shell.
3. [ ] **Doubled side effect.** Follow `record_expense`: the idempotency key is saved with `api.memo()`/the door's claim before the port call, and a replay returns the saved result or OUTCOME_UNKNOWN.
4. [ ] **Waiting costs money.** Confirm an approval waits as a stored sleep (no timer, no polling loop), and that `onWake`/the alarm is the only thing keeping it alive.
5. [ ] **Blind retry.** Confirm nothing retries an OUTCOME_UNKNOWN as if it were a failure; reconciliation is a person's step.

## NEEDS HUMAN (exactly what I must do)

1. Enable R2 in the Cloudflare dashboard and store the receipts (the deploy and its hard tests are done and recorded above).
2. Run the fifty-job measurement with a real model key and fill `docs/cost-report.md` and the cost model with measured numbers.
3. ~~Load the admitted KSoR rules in the worker and record each rule's document and version in every decision~~ done: see "KSoR verification" above (20 rules admitted, versions in `build.lock.json`, decision rows carry them).
4. ~~Answer the 11 practice questions on my own, without AI, and record the score and missed domains~~ done: 11 of 11 recorded below.
5. Check the five mistakes above by hand.
6. ~~Write my three reflection lines~~ done: see Reflection below.
7. Confirm the "Done when" sentence as mine.
8. Commit, tag `step-18-done`, push - only after the above.

## Gilsdorf: the final round

The first round was 9/10. A final round needs: the full suite green with the database wired (done at 198, but the Better Auth work in flight currently moves it), the real-harness evidence (done for the Node Harness, for a real Durable Object on workerd, and for the deployed Cloudflare worker), the R2 receipts (not done: R2 is not enabled on the account), the fifty-job measured cost (not done), the five-mistakes check in my own hand (not done), and the practice questions (not done).

## Practice questions

Practice: 11 of 11 (1 D, 2 C, 3 B, 4 A D, 5 B, 6 C, 7 A, 8 D, 9 C, 10 B, 11 C)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 9 of 9, Domain 5: 1 of 1, Domain 7: 1 of 1).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would measure the fifty jobs on the deployed worker earlier, instead of having one real data point and leaving `docs/cost-report.md` on the estimated model. I would check earlier whether R2 needs a payment card, because the receipts could not be stored at all and R2 stayed blocked. I would also do the five-mistakes check by hand and have the qualified expert confirm the draft action-to-rule mapping, and keep the "Done when" sentence marked pending until those are closed.

## Reflection

1. **What I learned:** I learned how Durable Workers save progress, recover from crashes, and prevent duplicate actions using idempotency keys.
2. **What was hard:** Understanding replay safety and durable waiting was challenging, but I understood it by learning how saved state and retries work.
3. **What I will learn next:** I will independently explore Cloudflare Workflows, Durable Objects, and how to build reliable long-running AI agents.
