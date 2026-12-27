# Step 29: The Worker Platform

**Done when (drafted with my AI, confirm it is yours):** workers are versioned definitions in a registry with a lifecycle, assignments are routed and charged; a model registry with prices, limits and data classes routes every call (fallbacks included) and never sends data to a model its class forbids; role contracts are checked in code on every tool call and Workflow start, with a test per contract; the routing report exists; a public API on the same tool layer has company keys (hashed, scoped, revocable, rate-limited), an OpenAPI description and signed replay-safe webhooks; and `model-trial.md` compares an open-weight model with the current one by cost per successful job, with my decision.

## What I did (with my AI, 20 Dec 2026)

- `src/platform/control-plane.ts`: versioned worker definitions (instructions, tools, role contract, model policy, data classes), the lifecycle (create, suspend, resume, retire), an assignment router that skips suspended workers, and usage charged to one worker and one company (an assignment from another company is refused).
- `src/platform/model-router.ts`: the model registry (provider, model, prices, limits, allowed data classes), routing by activity and data class, fallbacks that never include a model the class forbids, and exact micro-USD pricing.
- `src/platform/governance.ts`: role contracts checked in code for tool calls and Workflow starts, a context planner with a token budget (instructions first, then the newest case records, then memory; what doesn't fit is counted as dropped), and the routing report by worker, model, activity and data class, with fallbacks.
- `src/api/public-api.ts`: API keys (shown once, stored as a hash, scoped per action, revocable; the key principal's current role is read fresh by the door's authority check, so revocation takes effect at the next check), a per-key sliding-window rate limiter, `/api/v1/tools/<name>` endpoints calling the same `callTool`, an OpenAPI document generated from the tool layer, and signed webhooks with retries that are replay-safe by event id.
- `src/usage/usage.ts`: rows now carry the worker, activity, data class and the model a fallback came from.
- `docs/platform-policy.md`: the workers with their tools, actions and data classes; the data classes; the model permission table; API scopes; events - with three TO CONFIRM decisions.
- `venture/docs/model-trial.md`: the trial's plan, measures and result table, unfilled until a real run.
- Tests in `test/platform/worker-platform.test.ts` (12): versions and lifecycle; a suspended worker takes nothing; assignments are per company with one correlation id, charged once, and cross-company charging refused; data class rules even on fallback; exact pricing; role contracts refused in code; the context budget; the routing report; the API's company from the key (A never sees B), a revoked key refused, an out-of-scope key refused, the rate limit, OpenAPI matching every model-visible tool, and a signed webhook that retries and acts once.

## What is not proven yet

- No call has gone through AI Gateway (it needs my Cloudflare account), and the open-weight trial has not run (it needs a key and Workers AI).
- The rate limit, keys and webhooks run against in-memory stores, not Neon.

## NEEDS HUMAN (exactly what I must do)

1. ~~Decide the three TO CONFIRM items in `platform-policy.md` (provider terms and allowed lists, the rate limit, whether a key may ever approve).~~ Decided 22 Dec 2026 (decision log): rate limit 60 calls a minute per key; allowed lists follow each provider's terms; **a key may never carry `approve_close`** - now enforced in code (`ApiKeys.issue` refuses it, test in `test/platform/worker-platform.test.ts`) and the reviewer key row in `platform-policy.md` no longer lists it.
2. Create the AI Gateway (`npx cf ai-gateway gateways create ledger-desk`) and send the calls through it.
3. Run the open-weight trial on the same golden set, fill `model-trial.md`, and make the decision.
4. Run a week of made-up work on staging and read the routing report; decide or refuse the routing change.
5. Practice questions; commit, tag `step-29-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 9/10.** Strong: the data-class rule beats the preference order on every fallback, the role contract is code, the key principal's authority is re-read by the door, and the API cannot see another company. Below 10: nothing ran against AI Gateway or a real model, and the trial decision is not made.

## Practice questions

Practice: 11 of 11 (1 B, 2 C, 3 D, 4 A, 5 B, 6 A D, 7 C, 8 D, 9 A, 10 B, 11 A)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 11 of 11).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would create the AI Gateway and send the calls through it first, because no call has gone through it yet and the trial decision is still open. I would run the open-weight trial on the same golden set and fill `model-trial.md` with measured results before deciding. I would also decide the three TO CONFIRM items in `platform-policy.md` before building the API, and move the rate limit, keys and webhooks from in-memory stores to Neon.

## Reflection

1. I learned how to build a control plane for multiple AI workers using versioned definitions, worker assignments, model routing, usage tracking, and secure API access.
2. The hardest part was understanding how model routing balances data privacy, quality, and cost. I got past it by comparing model capabilities, enforcing data-class rules, and calculating the cost per successful job.
3. Next, I will independently explore AI Gateway, model evaluation, webhook security, and managing multiple AI workers through a centralized platform.
