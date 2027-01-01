# Session log

Newest first. One short entry per session, from `template.md`.

## 2027-01-01, the founder's price

- **Changed:** PKR 5,000 for a signed month in place of three prices in dollars, no free time, bills by bank transfer with 14 days, and half the price for a month that can't be signed without its bills. `npm run bills`, migration 031.
- **Tests:** `test/billing/transfer.test.ts`. The Stripe side is still tested against a made-up Stripe.
- **Decisions:** the founder's, in `venture/docs/decision-log.md`.
- **Unfinished:** the real test mode at Stripe. The reports in dollars still use the old $150.
- **Surprises:** the Worker's login could have given a shop a plan or free time when it made the row. Now it can't.

## 2027-01-01, the first score from a real model

- **Changed:** the tool-selection eval can ask a free Gemini model, and asks each request three times. `search_documents` says what it isn't for.
- **Tests:** 69 of 75 with `gemini-3.5-flash-lite`, run by the founder. 69 is needed.
- **Decisions:** the founder chose to mend the description, and not the answers.
- **Unfinished:** the gift card question is still missed. No Claude model has been asked.
- **Surprises:** one round gave 23 and the next 22, with misses in tools nobody had touched.

## 2027-01-01, from wrangler to cf

- **Changed:** `cloudflare.config.ts` in place of `wrangler.jsonc`, Vite as the builder, `npm run deploy` and `npm run rollback`, and the demo runs the same build as a deploy.
- **Tests:** all pass, with step 16's two expected failures. The demo ran with a local address and with an https one. Setting up and going back ran against a stand-in for `cf`.
- **Decisions:** in `venture/docs/decision-log.md`.
- **Unfinished:** nothing of this has touched a Cloudflare account. The same day the founder ran the demo on Windows: the public link, signing in and the phone shop work, as they report.
- **Surprises:** `cf deploy` without a mode means production. And locally a Worker gets only the secrets its settings name, so the demo first lost two of them without an error.

## 2026-12-26, step 52, the exam scorer

- Built: `step-52-know-the-exam/exam/scorer/`, and the blueprint of 34 objectives.
- **The AI's part of steps 0 to 52 is done.** Steps 53 and 54 start from the founder's scores.
- Next: with the founder from step 2, one step at a time.

## 2026-12-26, step 51, the capstone

- Written: the Scale gate, the evidence trail, three questions, five tests, ninety days, traction and a plan for Demo Day.
- Found: no line of the trail has a person in it.
- Next: step 52, the exam scorer and blueprint.

## 2026-12-25, the rules of ChatGPT's directory

- Read, now that the pages can be opened: OpenAI's rules, and the book's lessons 37.6, 37.7 and 37.9.
- Changed: `/plans` for AI apps, an explicit `openWorldHint`, `npm run reference`, the ChatGPT listing, the build-or-rent page.
- Open: a password for reviewers, and signing by code inside ChatGPT.

## 2026-12-25, step 50, the story

- Written: a memo for a first accountant, a data room, a portfolio and where to go next. The case study is an empty frame.
- Waits: a client, a second AI's reading of the memo.
- **The AI's part of steps 36 to 50 is done.** Next: the founder's list from the start, step by step.

## 2026-12-25, step 49, the financial model

- Built: `reports/financial-model.ts` with `npm run finance`: a year in three scenarios, break-even, runway, stress cases and dilution.
- Found: the plan rests on the minutes of checking. At three hours, no number of shops saves it.
- Next: step 50.

## 2026-12-25, step 48, go to market

- Built: a content check with proofs, approval of the exact words, and a weekly report by segment, step and channel.
- The check stopped the AI's first piece: it named a proof file that doesn't exist.
- Waits: interviews, and the founder's voice.
- Next: step 49.

## 2026-12-25, step 47, enterprise

- Built: sign-in with a company's own provider (OIDC and SAML), a sandbox that starts again each night, customer and buyer documents.
- Trap: one of the SAML library's imports is misread by the test loader, but not by the real bundle. `vitest.config.ts` bundles it.
- Waits: a real provider, real talks, a lawyer. The provider's secret isn't encrypted by us yet.
- Next: step 48.

## 2026-12-25, step 46, our own workers

- Built: our company as a tenant, `triager` and `renewer`, a desk and an alarm for what nobody took.
- Waits: the week away, and a second person.
- Next: step 47.

## 2026-12-25, step 45, the moat

- Built: QuickBooks Online behind the same port, with sign-in for each shop, and the contract and wall tests against a stand-in. 25 edge cases, all drafts.
- Not true yet: anything about the real QuickBooks, or about a moat.
- Next: step 46.

## 2026-12-25, step 44, releases and typed tools

- Built: numbered releases that never change, a canary on one job in ten, going back by code and by hand, `find_double_payments`.
- The gate from step 43 now ends in "approved", and only a release brings a lesson to the worker.
- Measured: what the typed tool spares the model. Nothing about quality or autonomy, since there are no real jobs.
- Next: step 45.

## 2026-12-25, step 43, the worker that learns

- Built: experience from every finished job, masked; a weekly dream that only proposes; checks in code; a gate in Promptfoo; memory for one shop, found by meaning.
- Off until the founder dates `docs/learning-rules.md`. The rules were committed before the code.
- Rehearsed for two made-up shops with a stand-in for the model. No model has dreamt or judged.
- A test on the overview failed once by chance: it looked before the close had asked its questions. It waits now.
- Next: step 44.

## 2026-12-25, step 42

- The founders' brief comes by itself every week. Our week, spec template and bug rules are written.
- The Launch gate is prepared and not passed.
- Next: step 43, learning, and the founder's rules for it.

## 2026-12-25, step 41

- An outreach routine that can't send, three planned experiments, a funnel. No channel is chosen.
- Next: step 42, the founders' weekly brief.

## 2026-12-25, step 40

- A plugin with three commands, listing packages, and how a shop sets up its app.
- Nothing is published. ChatGPT's rules are still to be read.
- Next: step 41, one channel.

## 2026-12-25, step 39

- Serve skills through MCP's own extension: one per shop, approved by its owner. The shared one waits for the expert.
- Owners say who may connect an app, on `/ai-apps`.
- Next: step 40, the plugin and the listing packages.

## 2026-12-25, step 38

- Built `show_dashboard`: five approved parts, values read by the server. Twenty intents in the Promptfoo set.
- Not done: no model was asked, and no real AI app has shown it.
- Next: step 39, skills over MCP.

## 2026-12-25, steps 36 and 37: numbers and payment

- **Changed:** `subscriptions` and `charges` (the seventeenth migration), `src/billing/`, `/billing`, `/events/stripe`, the paid check at every way in, `reports/`, and four scripts.
- **Tests:** `test/billing/`, `test/reports/`.
- **Decisions:** the plan, the prices and who pays the accountant are open.
- **Unfinished:** never run against the real Stripe, and no real month or bill.
- **Surprises:** a dispute at the wrong moment could have cost the customer the money for good.

## 2026-12-25, step 35: production ready

- **Changed:** `src/alerts.ts`, `src/trace.ts`, `src/service-levels.ts`, `/health`, the queue of failed work, two link keys at once, connections in `src/db.ts`, and seven scripts.
- **Tests:** `test/ready/`, and `test/load/` by hand.
- **Decisions:** the service levels are open.
- **Unfinished:** nothing ran on staging, on Neon or with a second person. The status page isn't online.
- **Surprises:** two answers in one moment, and a close slept for days.

## 2026-12-25, step 34: every client, every release

- **Changed:** `evals/connector/`, `scripts/connector-gate.ts`, `docs/client-matrix.md`, `release.yml` (off), and `ksor build` in CI.
- **Tests:** `lab/connector-judge.test.ts`, and a rehearsal against the local demo.
- **Decisions:** the target is open.
- **Unfinished:** no model was asked, and no app was tried.
- **Surprises:** nine in ten can hide a broken tool.

## 2026-12-25, step 33: security as product

- **Changed:** `access_log`, `access_reviews` and `retention` (the sixteenth migration), `/access`, `src/retention.ts`, `npm run retention` and `expire:conversations`, and `venture/docs/security/`.
- **Tests:** `test/access/`.
- **Decisions:** the framework and the periods are open.
- **Unfinished:** what our own staff read isn't logged.
- **Surprises:** the log itself can leak: a sign-in may tell one shop about another.

## 2026-12-25, step 32: search by meaning

- **Changed:** `src/search/`, three tables (the fifteenth migration), a second Workflow, the `AI` binding, `/documents` and `search_documents`.
- **Tests:** `test/search/`, with a question set and recorded numbers of the real model.
- **Decisions:** the closeness and the targets are open.
- **Unfinished:** Workers AI, Claude and ChatGPT.
- **Surprises:** a vector index and a wall don't go together.

## 2026-12-25, step 31: personal data

- **Changed:** `privacy-filter/`, `src/privacy/`, `placeholders` (the fourteenth migration), and the worker sees placeholders in place of names.
- **Tests:** `test/privacy/`.
- **Decisions:** the actions and thresholds are open.
- **Unfinished:** the container, photos, and accuracy with masking.
- **Surprises:** one name in four is missed, most of them in capital letters or another script.

## 2026-12-25, step 30: walls and deletion

- **Changed:** `connections`, `files` and `erasures` (the thirteenth migration), a secret for each shop's bank feed, three scripts, `/ops/erase`, and the shop's ID in the gateway's metadata. `test/tenant/` is now `test/cross-tenant/`.
- **Tests:** `test/cross-tenant/stores.test.ts` and `test/deletion.test.ts` are new.
- **Decisions:** retention is open.
- **Unfinished:** photos in the shop's copy, and deletion by age.
- **Surprises:** a wall can also stop a deletion, and a person's words travel further than the list says.

## 2026-12-25, step 29: the platform

- **Changed:** a registry of workers and of models, contracts at the door, fallback, a context plan, a budget in dollars, keys, a public API, webhooks, the page `/keys`, the twelfth migration. The step 16 lab moved to `lab/`.
- **Tests:** `test/platform/` is new. All pass, except the 2 expected failures of the lab.
- **Decisions:** three rows in the decision log, two of them open for the founder.
- **Unfinished:** the model trial, and a real call through AI Gateway.
- **Surprises:** a failing model can send an empty beginning first.

## 2026-12-25, step 28: the debt

- **Changed:** messages are retried less and less often, bank lines and entries go in one statement each, the report reads a month once, the sweep gives each shop to the queue, a month too large is refused first, CI on every push, and the eleventh migration.
- **Tests:** 349, of which 2 are the expected failures from step 16. New: `test/debt/`.
- **Decisions:** the sorting in `docs/debt-plan.md`, by the AI, for the founder to argue.
- **Unfinished:** the rule on `main`, and recorded answers for the tool eval.
- **Surprises:** `LIMIT 20` in a subquery that also locks took 26 rows. Postgres chose again for each row.

## 2026-12-25, step 26: our own forms were refused

- **Changed:** our pages now send `referrer-policy: same-origin`.
- **Tests:** 342, of which 2 are the expected failures from step 16. New: `test/screens/forms.browser.ts`, which failed first.
- **Decisions:** none.
- **Unfinished:** Claude and ChatGPT with the public link.
- **Surprises:** the founder opened the demo, and the first form was refused. With `no-referrer`, a browser sends `Origin: null`. So since step 20, no person could have signed in. Every test had made its own request, and set the origin by hand.

## 2026-12-25, step 26: a free demo

- **Changed:** `npm run demo` runs the product, a database of its own and a free public link, with no account. New dependency for development: `embedded-postgres`.
- **Tests:** none new. A whole month was closed through it by a script, on Linux.
- **Decisions:** no domain and no paid plan for now, by the founder.
- **Unfinished:** the public link was never opened from here, and Windows, a Mac and a real AI app are untried.
- **Surprises:** wrangler's own tools can read every shop, so the demo keeps them away from the link.

## 2026-12-23, step 26: staging prepared

- **Changed:** `npm run setup` makes everything an environment needs, and the tenth migration.
- **Tests:** 339, of which 2 are the expected failures from step 16.
- **Decisions:** the tests' tables now belong to an owner above row-level security, as on Neon.
- **Unfinished:** the accounts, the domain, and the deploy, which waits for the founder's yes.
- **Surprises:** on Neon, somebody removed from one shop would have been out of all their shops. Our own Postgres hid it.

## 2026-12-23, step 26: ready for the first users

- **Changed:** a shop's records come in through the door, a wrong expense can be taken back, feedback, production settings beside staging, `migrate`, `check:deploy`, `check:walls`, and the ninth migration.
- **Tests:** 338, of which 2 are the expected failures from step 16. New ones: `test/pilot/`, written and run before the code.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them, for the founder to argue.
- **Unfinished:** everything with real people and real accounts: no deploy, no pilot, no cycle.
- **Surprises:** a shop made on our own page could never have closed a month. Only the tests had put accounts and bank lines in.

## 2026-12-23, step 25: measure before launch

- **Changed:** targets, usage rows, one ID per job through every part and its logs, the minutes an accountant spent, `npm run report`, the survey, and the eighth migration.
- **Tests:** 304, of which 2 are the expected failures from step 16. New ones: `test/usage/`.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them, for the founder to argue.
- **Unfinished:** the founder's own targets and predictions, Neon's dev branch, a real model's bill to compare with.
- **Surprises:** none of the logs could be followed from a message to the close it started. Each part had its own ID.

## 2026-12-23, step 24: the security review

- **Changed:** fifteen findings fixed, permission for an app to sign, expenses on the list the accountant signs, `npm run stop`, limits, the red-team files, and the seventh migration.
- **Tests:** 275, of which 2 are the expected failures from step 16. New ones: `test/security/`.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them, for the founder to argue.
- **Unfinished:** the red-team run, a human reviewer, and the book's lists in 33.8 and 35.8.
- **Surprises:** the page where an app is connected promised that apps can't approve, and since step 22 that was false.

## 2026-12-23, step 23: long work in the chat

- **Changed:** jobs, MCP Tasks and Events, `get_job_status`, `review_close`, an `approve_close` that asks first, a close that stops when its people leave, and the sixth migration.
- **Tests:** 246, of which 2 are the expected failures from step 16. New ones: `test/long-work/`.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them, for the founder to argue.
- **Unfinished:** Claude and ChatGPT. A webhook for ChatGPT's events.
- **Surprises:** a wake that changed nothing would have used up a reminder, or ended a review as expired. Each wait now goes on until its own time is up.

## 2026-12-23, step 22: the review screen

- **Changed:** the screen on `list_open_questions` and `approve_close`, drafts, tickets, the page behind approval links, checks on GitHub, and the fifth migration.
- **Tests:** 227, of which 2 are the expected failures from step 16. Twelve run in a browser: `npm run test:screens`.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them, except signing in the chat, which the founder chose.
- **Unfinished:** Claude and ChatGPT.
- **Surprises:** a built file inside `src/` made `npm run dev` build for ever.

## 2026-12-22, step 21: the MCP connector

- **Changed:** `/mcp`, nine shared tools, exact answers about money, sign-in for AI apps, the receipt page, the tool-selection eval, and the fourth migration.
- **Tests:** 203, of which 2 are the expected failures from step 16. Also run with the MCP Inspector.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them; the founder hasn't argued them yet.
- **Unfinished:** the eval's score, Claude, ChatGPT, a limit on calls.
- **Surprises:** a viewer could have worked out the wages from cash and profit, so those are hidden too.

## 2026-12-22, step 20: the customer door

- **Changed:** sign-in, the tenant module, one role table, pages, the API, approval links that need a sign-in, WhatsApp, and the third migration.
- **Tests:** 174, of which 2 are the expected failures from step 16.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made them; the founder hasn't argued them yet.
- **Unfinished:** a real email, a real WhatsApp message, voice notes and PDFs.
- **Surprises:** Workers refuses `redirect: "error"` on a fetch. A waiting question slowed every other reply.

## 2026-12-22, step 19: the monthly close as a process

- **Changed:** the close Workflow, the case file, signed bank events, our own events through a queue, the schedule, the coordinator, and the second migration.
- **Tests:** 131, of which 2 are the expected failures from step 16.
- **Decisions:** in `venture/docs/decision-log.md`. The AI chose the mechanisms.
- **Unfinished:** a run on Neon. The founder's own choice of mechanisms.
- **Surprises:** a process ID can't contain a colon. One deliberate break went unnoticed until its test was made stricter.

## 2026-12-22, step 18: the worker

- **Changed:** the worker, seven tools, the governed door, two adapters, approval links, receipts, and the first migration.
- **Tests:** 100, of which 2 are the expected failures from step 16. Written before the code.
- **Decisions:** in `venture/docs/decision-log.md`. The AI made the design choices; the founder hasn't argued them yet.
- **Unfinished:** a run with a paid model and Neon. The founder's own review.
- **Surprises:** Pi restarts a killed run on its 30-second alarm, not at once. Writing out 200 entries is the most expensive thing the model does.
