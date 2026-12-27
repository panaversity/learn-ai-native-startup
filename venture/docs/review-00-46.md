# Full review, steps 00-46 - 21 Dec 2026

Eight independent reviewers (one per range, plus a code-security reviewer and a docs/honesty
reviewer) read each step's `README.md` as the requirement source and `NOTES.md` + the files in
`venture/` as the evidence. I then re-checked the most serious findings myself.

Legend: [B] blocker, [S] should fix, [N] nit. ✓ = I re-checked this one myself.
"Reviewer-reported" findings come with a file and line from the reviewer but were not all re-run.

At review time the product suite ran 337 passed, 16 skipped, 1 failed suite (payments, mid-write by
a concurrent session); `test/payments` now passes 10/10. Typecheck was clean in every reviewer run.

## Step by step

### 00 Readiness check - PARTIAL
- [S] The skills self-test failed in the learner's own PowerShell session (work-checker 47/51,
  practice-questions crashed) and passed only under WSL (`step-00/NOTES.md:20-21`). The checklist
  asks for a pass in your session; the cause is the academy-owned scripts.
- [N] Founder check B asks for a monthly budget; the answer is "minimal for now" with no number (`NOTES.md:8`).
- Good: the failure was reported honestly, no academy file was edited to make it pass, and checks A-D hold no personal details.

### 01 Founder workspace - VERIFIED
- [N] The tracker says the bio finished "three rounds (final 9.5)", but the recorded grades are
  Clear 9.5, Specific 7.5, Honest 9.5 (`docs/STEP-00-46-EXECUTION-TRACKER.md:59` vs `step-01/NOTES.md:18`).
- Good: `venture/CLAUDE.md` is 37 lines with the right rules; the decision log is dated.

### 02 How AI workers work - PARTIAL
- [S] NOTES records practice 11/11 (`:37`) while the reflection says "First I will answer the eleven
  practice questions myself" (`:86`): the score cannot be trusted until reconciled.
- [S] No record that the Console workspace and its spending limit exist (a checklist item).
- [N] Earlier sections still say "no trace.json and no real fixture exists" (`:14-15,25`), contradicted by the later real-run section (`:52-60`).
- Good: the failures (HTTP 400/429, unknown cause, no retry) are reported honestly; 76 tiny-worker tests pass (✓ I ran them).

### 03 Code you can direct - PARTIAL
- [S] `REVIEW.md:3` credits the AI co-founder as the reviewer, while `NOTES.md:9` says "I reviewed
  it ... added a failing test, fixed the code": the step's target is the founder's own review.
- [S] The tests-first history is invisible: the folder is one commit.
- [N] "Done when" still has the draft prefix; Gilsdorf is one self-review round.
- Good: `SPEC.md` has 10 cases; 12 behavioural tests pass (✓ reviewer ran them).

### 04 Agent skills - PARTIAL, with a blocker
- [B] ✓ The installed copies `.claude/skills/business-or-personal/SKILL.md` and
  `.agents/skills/...` (hash 72D9B9E5) differ from the source `venture/skills/...` (8AD1FB77) and
  still claim an accountant reviewed the rules on 15 Dec; the source says no qualified accountant has
  reviewed them. The agent loads the overclaiming copy.
- [S] No rule carries the required "AI expert, verified against [source]" mark; several are "not checked".
- [N] `interview-debrief/TESTS.md` contradicts itself about tool-level loading.
- Good: the limits (expert hour, real inputs, host loading) are listed openly.

### 05 The cloud in an afternoon - PARTIAL
- [S] "Every resource is deleted" is not met: the Neon table, role and budget alert are kept
  (`venture/toolkit/cloud-afternoon/CLEANUP.md:31,38`), yet the tracker marks the step VERIFIED
  with every resource deleted (`docs/STEP-00-46-EXECUTION-TRACKER.md:100-109`).
- [S] NOTES contradicts itself on whether the deployed half was done (`:56,73` vs `:58-67`).
- Good: a real deploy with live routes, a screenshot, and a red/green RLS proof on real Postgres.

### 06 Measure an AI worker - PARTIAL
- [B] Defence 1 is not recorded and there is no `step-06-done` tag (`NOTES.md:27,47-52,74-75`).
- [S] ✓ The category check is exact string equality (`golden/check.ts:47`), so "5100 - Cost of goods
  sold - ingredients" counts as wrong for 5100. Four graded answers are format-only failures;
  normalised, both models would sit at 8/15 and the comparison and model choice change.
- [S] ✓ "34% cheaper per job" is wrong: 290/487 means 40.5% cheaper. "Equal or better on every
  number" is contradicted by the same row's judge split (9/15 vs 10/15) (`NOTES.md:63`, decision log).
- [S] The judge is `gemini-3.1-flash-lite`, the same model as the economy worker (`NOTES.md:16`).
- [S] The accountant's review is only a transcription, with no reviewer identity/date and no saved
  original; `golden/README.md` says the original is in `venture/evidence/`, which it is not (✓ I checked).
- [S] ✓ The dev scores are stale too (C09 and C15 are not held out), not just the held-out score (`NOTES.md:27`).
- [N] Both models are "lite" yet the report labels them Frontier and Economy.
- Good: ✓ I recomputed the costs from `results.json` and the report matches exactly (economy
  $0.005916, frontier $0.010298, judge $0.006346); no key reaches an error, log or report; the
  report separates errors, held-out cases, category and reason, and the judge's cost.

### 07 Choose your vertical - VERIFIED
- [S] The buyer is "still open" in section 3 (`vertical-decision.md:26`) but DECIDED as owner-manager at `:47,108`.
- [N] The FX rate is 280 PKR/USD in `first-price.md:8` and 278 in `market.md:88`.
- Good: the eight tests are scored conservatively (11/16), the case against is written first, and the four PPP questions are answered.

### 08 The founding pair - PARTIAL
- [S] 13 of the 20 rules were admitted while marked "not yet verified against the primary text"
  (`step-08/NOTES.md:20`; e.g. `rule-02-source-document.md:19`); the no-expert route requires each
  to be marked "AI expert, verified against [source]" after you check it.
- [N] The `ksor build` refusal of an unauthorised approver is claimed but never shown.
- Good: 20 rule documents with examples and sources, `human:founder` as the only approver, no AI-written approval, and an honest `signed: no` expert line in the review contract.

### 09 A problem you can test - VERIFIED
- [N] "Done when" keeps the "(drafted with my AI, confirm it is yours)" prefix (`NOTES.md:3`, and steps 08, 10-14 too).
- Good: problem v1 kept beside each round's change, three assumptions with pre-set thresholds and kill criteria, and a real case against.

### 10 Market and competitors - PARTIAL
- [S] The complaint tables read as collected review evidence, but `NOTES.md:10` says no review was read,
  and `market.md:26,38` admits G2 returned 403 and the excerpts are unverified.
- [N] Market size is an illustration and a ceiling (PKR 162bn), not a defensible SOM from sourced inputs.
- Good: the arithmetic is internally correct (✓ recomputed: TAM 3bn, SAM 150m, SOM 1.5m), every input is labelled, and the trends are sourced.

### 11 Plan customer discovery - VERIFIED
- [S] The interview guide and consent script are dated 20 Dec, after the interviews they were meant to govern (15-19 Dec in the tracker).
- Good: the tracker is anonymised by construction (no name/email/phone columns) and the consent script covers who/why/notes/recording/stop.

### 12 Talk to real people - UNRESOLVED
- [B] The ten interviews are not established as real. `synthesis-1.md:3` (written 20 Dec) says INT-04
  was still a template; `step-14/NOTES.md:45` says INT-04, INT-09 and INT-10 were templates;
  `step-11/NOTES.md:25` and the 19 Dec decision-log row say no interview had run. ✓ The ten files
  were all written on 20 Dec, 14:44-15:37, and committed in one commit (6711845) with dates claiming
  15-19 Dec. INT-10 is written in the third person.
- Why it matters: a fabricated interview fails the step outright, and problem v5, the price anchors and gate 1 rest on these.
- What is needed: the founder confirms the conversations happened, with raw notes/consent, or corrects the record.

### 13 Price it before you build - VERIFIED
- [S] The price document contradicts itself on the anchor count: "three gave a monthly amount" (`first-price.md:4`) vs "the two who named a figure" (`:74`).
- [N] FX 280 vs 278 again.
- Good: ✓ the cost-model tests pass 4/4 and every figure recomputes (model $0.2070 + runtime $0.0005 + review $5.00 = $5.2075; contribution $3.7211); assumptions are labelled measured/quoted/guessed.

### 14 The prototype as a prop - PARTIAL
- [S] `step-14-done` points at `e52deb2` ("docs: execution tracker..."), which predates the step's own write-up in `6e6558a`.
- [N] The prototype README says no sessions have run while PS-01..PS-05 exist.
- [N] `MY-HUMAN-TASKS` says the tag is missing; it exists on the wrong commit.
- Good: ✓ the prop tests pass 6/6; five sessions are recorded as behaviour with consent and no identifying detail.

### 15 The idea gate - PARTIAL
- [B] Defence 2 and the tag are missing and the vertical decision is still "not final" (`idea-gate.md:53`).
- [S] "Proceed with accepted risk" is honest but departs from the founder's own pre-registered Proceed test (gate 3 unmet).
- Good: gate statuses were corrected after a second-AI review instead of left inflated; compliments are explicitly not counted.

### 16 Choose the foundation - PARTIAL
- [S] The second foundation was never built: no `@openai/agents`, no SDK shell (`deploy/README.md:48`), so the memo compares a measured Pi with an untested SDK.
- [S] The kill test and the economy-model score never ran; every memo number is estimated (`foundation-memo.md:9-23`).
- [N] `^1.8.0` allows 1.9.x while CLAUDE.md says 1.8.x.
- Good: the pins and the decision-with-reason table are real, and the choice is logged as provisional.

### 17 Architecture, scope and CLAUDE.md - VERIFIED
- [S] `spec.md` is headed "Failure cases (each has a test)" but the refund case has none (`spec.md:39-52`).
- [S] The founder-owned artifacts were AI-produced: the spec says "Drafted with my AI" and the sketch came after `architecture.md` (`step-17/NOTES.md:32-34`).
- Good: `architecture.md` maps onto the four layers and the book's six, `scope.md` has eight reasoned exclusions, and MCP is read-only in the MVP.

### 18 Build the durable worker - PARTIAL
- [S] The fifty-job cost run and the R2 receipt are missing; `cost-report.md:3` says no run happened.
- [S] The signed approval link is not bound to the entries it authorises (`approvals.ts:5`; the post reads `LedgerPending` at post time, `pi-runtime.ts:172-196`).
- [S] The five-mistakes self-check and the founder checks are unchecked; no tag.
- Good: the Pi harness tests pass (✓ 10/10 in the reviewer's run), the door orders decision-before-port and intent-before-side-effect, the tables are append-only with forced RLS, and the workerd kill/restart driver is real.

### 19 Workers delegate, workflows execute - PARTIAL
- [S] The product's "Workflow" is a plain TS state machine; the only Cloudflare Workflow is a fake-ledger demo with a 60-second approval wait (`deploy/stage3-worker.ts`).
- [S] Queue, Cron and the coordinator DO are not in the product path (`coordinator.ts` uses memory).
- [N] The Neon test's "reviewer without authority" case is refused by a stand-in callback, not memberships.
- Good: ✓ the Neon receipt backs 8/8, and the case file (origins, two times, append-once, supersession) is real.

### 20 The customer door - PARTIAL
- [S] The staging door still signs in with hardcoded demo tokens (`deploy/pi-worker.ts:43-54`); Better Auth is not deployed, so the live break-in attempts ran against demo sessions.
- [S] WhatsApp drops media and is not mounted; no test proves a chat reply cannot approve.
- [S] `/api/v1/closes/approve` and `/api/v1/expenses` return 200 without doing anything (`tenant/api.ts:35-44`).
- Good: the Better Auth + organization integration test is genuine on Neon, the tenant module is one function from session to membership to company, and approval links are reviewer-bound, expiring, one-time.

### 21 Your product as an MCP connector - PARTIAL
- [B] The connector is a hand-rolled JSON-RPC subset, not `createMcpHandler`; the MCP SDK is not installed (`src/mcp/server.ts`, package.json).
- [B] No OAuth: the deployed connector uses one shared static key mapped to a fixed viewer (`demo-connector.ts:34-46`).
- [S] The tool-selection eval scored 13/20 against 18, with at least one questionable expected label (`evals/tool-selection.jsonl:19`).
- [N] `docs/mcp-tools.md`'s table breaks at line 18 (rows outside it).
- Good: one registry feeds both faces (✓ tested), `ask_books` computes exactly in code and cites, and cross-tenant/injection tests are behavioural.

### 22 Your first MCP app - PARTIAL
- [S] The draft is saved but never loaded by the screen, its store is in memory, and the approval page is a different read-only page with no route (`review.ts:56-67,340-360`).
- [S] No host has rendered the screen; no screenshots.
- [S] Three TO CONFIRM decisions are still open (`docs/screens.md:58-67`).
- Good: every click is a server-checked tool call, HTML/script in customer data is escaped, and the payload budget drops and counts instead of truncating.

### 23 Long work in the chat - PARTIAL
- [B] The confirmation can be completed by the model itself: `approve_close` returns the sealed state and the fallback code to the model (`registry.ts:200-211`), which can pass them back in the same run; no MCP elicitation is sent (`confirmations.ts:111-161`). That proves the server issued the seal, not that a person confirmed.
- [S] Tasks and Events are hand-rolled, not the MCP extensions; the event queue is in memory.
- [S] `get_job_status` says "working" for a period with no close at all (`tasks.ts:23-24,39-40`).
- Good: the sealed state is HMAC-bound to company, person, tool, arguments and expiry, claimed once, with tests for cross-person, changed arguments, expiry, forgery and reuse.

### 24 Security review before any user - PARTIAL
- [S] F5 is claimed "fixed with a test", but no test covers the code-oracle message.
- [S] The red-team never ran, section 4 (human review) is empty, Defence 3 is not recorded, no second-AI review is saved.
- Good: F1-F4 are real findings fixed with matching tests, accepted risks are written with owner and revisit date, and `npm audit` is 0.

### 25 Measure before launch - PARTIAL
- [S] No usage row is ever written by the worker, the Workflow or the MCP server: `recordUsage`'s only product caller is the unwired control plane. `usage` has no Neon store, and `migrations/0003_usage.sql` lacks the columns `src/usage/usage.ts:19-23` now requires.
- [S] The report's definitions differ from `metrics.md`: activation is any usage row (`weekly-report.ts:56`), and Day 7/30 count any later day (`:65-66`).
- Good: ✓ I ran 50 made-up jobs on the Neon dev branch (rolled back) as `ledger_worker`: the tenant wall holds (17/17/16 rows per company) and the real report function prints 77.3% accepted of judged. Note for future tests: `neondb_owner` has BYPASSRLS, so owner-run RLS tests prove nothing. `metrics.md` has concrete definitions and PROPOSED targets, and a usage input carrying a company id is refused.

### 26 First users - BLOCKED (honestly)
- [B] No production deploy, no pilot sponsor, no signed contract, no iteration cycle; the pilot folder holds templates only.
- [S] The cross-tenant suite has never run against a deployed platform with two real accounts.
- Good: the statement import is solid (whole-file validation, one door command keyed by file hash, exact money, four behavioural tests) and no pilot was invented.

### 27 The PMF verdict - BLOCKED (honestly)
- [B] The verdict document is a template with no data, no Defence 4 and no second review (`pmf-verdict.md:3`).
- [N] Practice, reflection and the decision-log row are pending (true across 25-30).
- Good: the template refuses data-free numbers, its targets mirror `metrics.md`, and the tracker says BLOCKED.

### 28 Pay down the debt - PARTIAL
- [S] The CI step labelled "tool-selection eval" is only the scorer's unit test (`ci.yml:24-26`); the real eval needs a key.
- [S] CI has never run and cannot block merges yet.
- [N] Two migrations share the number 0004 (`0004_better_auth.sql`, `0004_door_records.sql`).
- Good: the 22-finding audit is specific, sprint-1 fixes are real with failing-first tests (mixed-currency total, WhatsApp crash, id collision), and `debt-plan.md` triages with reasons and dates.

### 29 The worker platform - PARTIAL
- [B] The control plane, model router, contracts and context planner are used only in tests; nothing in the worker, MCP, tools or deploy imports them.
- [B] The public API is mounted nowhere and its key principal would be refused in production: `neonMemberships` reads only Better Auth's `member` table, so `api:key-...` gets no role (`neon-memberships.ts:14-18`, `door.ts:96-97`).
- [S] The usage table still lacks the new columns; `CLAUDE.md` does not list `src/platform/`, `src/api/` (the same drift as D20).
- Good: 12 behavioural tests with exact micro-USD pricing, data class beating preference, revoked and out-of-scope keys refused, and OpenAPI asserted equal to the tool schemas.

### 30 Tenant walls and deletion - PARTIAL
- [B] Erasure of personal content in case files and door records cannot work on the real database: `ledger_worker` has no UPDATE on `case_records.text` and door records are trigger-immutable; only memory stores are tested (`test/deletion/deletion.test.ts:44-64`).
- [B] Company deletion cannot run: `scripts/delete-company.ts:15-20` throws even with env set, and `neon-targets.ts:25-36` omits door intents/evidence/approvals/idempotency, connector credentials and phone links.
- [S] `stores.md` lists a Neon connector-credential store that does not exist and omits the WhatsApp link store; the suite does not cover messaging, Workflows, DOs or logs.
- [N] A full person-shaped name is hardcoded as a masking fixture (`test/cross-tenant/isolation.test.ts:188`), against the academy's run-time rule.
- Good: the cross-tenant suite is broad and behavioural, including the injected-invoice attack; deletion verifies after every store and writes an `incomplete` record when something remains.

### 31 Keep personal data in its place - PARTIAL
- [B] The privacy module is not called by any live flow (only search ingest, which nobody calls); no flow policy is configured; no Container binding exists.
- [B] The action column and retention are empty, and the filter model was never measured (only the rules baseline: 100% fixed formats, 0% names).
- [S] The canary suite runs synthetic policies through a stub, not the product's real flows.
- [S] Overlapping spans merge to the first label, so a phone inside a person span can be dropped when a flow masks only phones (`spans.ts:9-27`, `flows.ts:32-39`).
- Good: fail-closed is correct and tested, mask-and-restore is tenant-keyed with forced RLS, and the Container adapter re-validates spans and rejects unknown labels.

### 32 Search by meaning - PARTIAL
- [B] `search_documents` is advertised but has no dependency in either deployment, so every call returns "Search is not configured" (`registry.ts:405-416`, `pi-worker.ts:162-175`).
- [B] Ingest and publish have no runner outside tests.
- [S] The Neon similarity query relies on RLS as a post-filter over a global HNSW index (`neon-store.ts:95`); no iterative scan.
- [S] The retrieval eval uses the bag-of-words test embedder; the index's privacy flow is set to `pass` (not a founder choice).
- [N] NOTES says 14 passed; locally 12 passed with 2 Neon tests skipped.
- Good: the in-memory store filters by company before similarity, the Neon tables are forced-RLS with least grants, and B's closest passage is proven never to return to A (also on Neon).

### 33 Security and compliance as product - PARTIAL
- [B] The compliance controls are not wired: nothing imports `src/compliance` outside itself; audit events are not emitted from sign-in, role change, export or deletion; no Cron for retention; the access review is not scheduled.
- [S] `audit_log` refuses deletes by trigger even for the owner, while the retention policy proposes deleting audit rows after seven years.
- [N] `questionnaire.md:89` says 0008 is not applied while NOTES says it is.
- Good: the audit log is append-only at the database level with an owner-only policy re-checked against Better Auth, and the Neon integration test is behavioural (cross-company write, viewer reads, update/delete refusals).

### 34 Every client, every release - PARTIAL
- [B] The connector eval has never run: no score, the 90% target is a proposal, no screenshots.
- [S] The "release gate" is not a gate: the eval step skips without a token and the final job only echoes a message (`connector-eval.yml:95-99,171-178`).
- [S] The runner's span attribute names are guessed, not validated against Promptfoo's trace shape.
- Good: the 46-row set is validated against the registry (22 no-tool, 5 approval, 2 screen), every row has code assertions and no model judge, and the client matrix marks every untested cell UNCONFIRMED.

### 35 Production ready - PARTIAL
- [B] The load test drives memory stores, not the deployed platform; no `load-report.md` exists.
- [B] Restore drill, incident drill, status page, correlation-ID tracing and Defence 5 are missing; both drill docs are templates.
- [S] The alert evaluator has no data source and no delivery: usage rows are not recorded and nothing sends symptoms anywhere.
- Good: the load harness is budget-capped and refuses without a cap, the service-level evaluator is real code with fifth-working-day logic, and the runbook covers five incidents with stop switches.

### 36 Know your numbers - PARTIAL
- [S] No real month: no bills, no usage rows, CAC/LTV/payback PENDING; at the estimated cost the price hypothesis sits below both floors (`unit-economics.md:9-47,80-98`).
- [S] The reviewer cost ($10/h) and review time (30 min) are guesses that dominate 96% of the modelled cost; 280 PKR/USD assumed.
- [N] No decision-log row for the price-vs-floors decision.
- Good: exact money throughout (bigint micro-USD, largest-remainder splits, no mixed-currency sum), anonymized printed reports, "0" for the privacy line means not measured, and 26 tests pass.

### 37 Get paid - PARTIAL
- [B] The paid check is not called anywhere: `assertMayStartWork` has no importer outside the payments module, so unpaid companies can still start work (`paid-check.ts:80-87`).
- [S] The Stripe adapter is a skeleton that throws; no sandbox call, meter, webhook, product or price exists.
- [S] The pricing decision is not logged; the docs are draft-only.
- Good: the library is thoughtfully designed (exact bigint money, two-layer idempotency, append-only disputes/credits, strict card-free schemas) and ✓ its 10 tests pass. `payments.md` is honest about the limits.

### 38 Generative UI - NOT DONE
- [B] No `parts.md`, no `show_dashboard`, no intent eval, no screenshots; only step 22's review screen exists.
- (The practice score and reflection are now in NOTES; they are not step evidence.)

### 39 Skills over MCP - PARTIAL
- [B] The Skills over MCP extension transport is not built; only standard MCP tools exist; no host test, no `skills.png` (NOTES says so honestly).
- [B] The skills service is never constructed in a deployment: `new SkillsService` appears only in tests, and `registry.ts:428` throws "Skills are not configured" - yet the doc says the tools work over standard MCP in any app.
- [S] "The owner decides who may connect" is not enforced: `canConnect` is called only from tests.
- [S] Approval is audited only through an optional test callback, not step 33's audit log.
- Good: clean separation, a cache key that always starts with company and person, cross-tenant tests at both levels, and a careful migration (forced RLS, column-level grants).

### 40 Plugins and the directories - NOT DONE
- [B] Nothing exists yet: no `venture/plugin/`, no `distribution.md`, no listing packages, no `customer-setup.md`.

### 41 A repeatable channel - NOT DONE
- [B] Nothing exists yet: no `channel.md`, `funnel.md` or experiment files.

### 42 The founder operating system - NOT DONE
- [B] None of the four operations documents or the Launch gate exist; the scheduled weekly brief has no Cron Trigger.

### 43 The worker that learns - NOT DONE
- [B] No experience/memory tables, no Dream Workflow, no gate, no `learning-rules.md`.

### 44 Releases and typed tools - NOT DONE
- [B] No release/canary/rollback/budget module and no typed-tool framework.

### 45 Your moat - NOT DONE
- [B] No edge-case suite, no external adapter, no audit or moat documents.

### 46 The company runs on workers - NOT DONE
- [B] No bottleneck map, no internal worker, no role contract, no week-away log.

## Cross-cutting findings

### Security and authority (my own re-check where marked)
- [B] The approval gate is a bare model-controlled key: it is not bound to the entries or amount,
  does not expire, is not consumed, and `approve_close` takes the intent id from model input
  (`door.ts:123-157`, `0004_door_records.sql:42-47`, `registry.ts:149-157,187`). A prompt injection
  could get an owner to approve intent X and then post different entries.
- [S] Approvals are attributed to the wrong person: `door_approvals.approved_by` is `'door'` and the
  post runs as the conversation's caller, not the reviewer (`neon-stores.ts:13,25`, `pi-runtime.ts:184-186`).
- [S] Screen-only tools are only hidden from the list, not refused in `callTool`, so a model can call
  `submit_review` and forge a "human-confirmed" record (`mcp/server.ts:78-92`, `registry.ts:473-480`).
- [S] `/close/approve` sends an approval event to a workflow id from the token without checking it belongs to the caller's company (`close-api.ts:99-106`).
- [S] `/approval-link` mints a signed link for any intent and any reviewer without checks (`pi-worker.ts:261-271`).

### Key handling
- No key leak was found anywhere (✓ reviewers scanned; `http-error.ts` never reads the body).
- [S] Raw library error text is returned at the HTTP boundary (`deploy/pi-worker.ts:284-289`, `stage4-worker.ts:131-137`).
- [S] `scripts/run-tool-selection.ts:62` puts a provider response body into an error.

### Money
- [S] The approval threshold sums signed minor units across currencies (`door.ts:156-157`, `statement-import.ts:17,58-65`): a credit can offset a debit, and PKR is added to USD.
- [S] ✓ tiny-worker `costMicroUsd` is float arithmetic with fractional prices (`prices.ts:48-56`): 1000 × 0.3 = 300.00000000000006. The comment claims integer micro-dollars.
- Good: the product core's money is exact bigint throughout.

### Privacy
- [S] Placeholder mappings can collide: the nonce is the first 6 chars of a caller-supplied mapping id, saves conflict by doing nothing, and search ingest passes one fixed id (`mask.ts:41-63`, `store.ts:68`, `search/ingest.ts:62`), so restoring a second document can insert the first's value.
- [S] The main model path never applies the privacy module (`pi-runtime.ts:138-153`); the only wiring is search ingest.

### WhatsApp
- [S] The linking code has no expiry or attempt limit and the only implementation's codes are sequential and never expire (`whatsapp.ts:13-47`).
- [S] The channel forwards text to a full conversation with no tool restriction, so "a chat reply can never approve" is not enforced (`whatsapp.ts:145-148`).

### Docs honesty
- [S] The tracker's summary says 237 passed (`:599`) while its own FINAL run says 332 (`:682`); step 37 is marked NOT STARTED though payments code exists; step 05 is VERIFIED though cleanup is incomplete; step 19 is VERIFIED while its row admits the deployed Workflow uses a fake ledger.
- [S] `MY-HUMAN-TASKS` says steps 31-46 are "not built yet", contradicting the tracker (31-36 and 39 are built); step 20 has two items numbered 3; it repeats a review-contract claim that is already fixed.
- [S] Four decision-log rows dated 21 Dec leave "Who decided" blank (`decision-log.md:69-72`), against the log's own rule.
- [S] `golden/README.md` says the accountant's original message is in `venture/evidence/`; it is not.
- [S] The C04 "decided before seeing any result" timing cannot be shown from the repo (the held-out eval ran on 20 Dec and its outputs are in results.json); attribute it to the founder instead of stating it as fact.
- [N] The tracker's baseline is stale (commit, changed paths, missing tags that now exist).

### Repo hygiene
- [S] Committed build output: 20 tracked files under `venture/product/.eval-build/` (now deleted in the working tree), not ignored by any `.gitignore`.
- [S] Secret- and person-shaped literals in source, against AGENTS.md's run-time rule: `test/privacy/canaries.test.ts:19-25`, `test/privacy/privacy.test.ts:35`, `src/privacy/eval.ts:51-54`, and the name fixture at `test/cross-tenant/isolation.test.ts:188`.
- Good: `.env`, `.dev.vars`, `node_modules`, `.wrangler` and `.cloudflare` are ignored and untracked; interview evidence and the tracker CSV hold roles and size bands only.

## What is genuinely good
- The tenant rails are real where they are built: forced RLS on every product table with default-deny, a worker role without BYPASSRLS/DDL, the company from the session, strict command schemas, and a strictly-tested money module.
- The honesty culture is real: most steps say IMPLEMENTED, NOT VERIFIED; blocked steps stay BLOCKED with no invented pilot; limits are written in the NOTES instead of hidden.
- The test suite is large and behavioural where it exists: 322-337 keyless tests passing, cross-tenant attacks (including an injected invoice), canary privacy tests, approval replay, and a real workerd kill/restart driver.
- Several documents are excellent: `review-contract.md`, `stores.md`/`deletion.md`, the security-review accepted-risk table, `unit-economics.md`'s labels, and the interview tracker's anonymity.
- The step 6 eval is a real measurement with correct arithmetic, separated errors, a held-out split and a separate judge cost.

## The 5 things to fix first
1. Confirm or correct the step 12 interview record; everything downstream depends on it.
2. Bind approvals to what they authorise (entries hash, expiry, single use, server-derived key).
3. Wire the built-but-unwired controls into the live paths: paid check (37), privacy (31), search (32), compliance audit (33), skills (39), platform contracts (29).
4. Make the real RLS and cross-tenant integration tests run in CI, rather than skip silently.
5. Reconcile the tracker, the human-tasks list and the decision log with the repo, and fix the stale installed skill copies (step 04).
