Done when (founder, 17 Dec 2026, her words): Step 34 complete hua jab Ledger Desk connector Claude aur ChatGPT dono mein successfully run hua aur 62 test questions ke through tools, arguments, screens aur owner approval verify ho gaye.

Production: https://ledger-desk-prod.kiryana-ai.workers.dev   Staging: https://ledger-desk-staging.kiryana-ai.workers.dev
Route: On my own
Hours: 4 hours (founder, 17 Dec 2026)

# Step 34: Every Client, Every Release: Connector Evals and Cross-Client Tests notes

> **Scaffold by the co-founder, 17 Dec 2026.** Facts and links come from the repo. Every ⏳ and every section marked *yours* must be written by the founder in her own words; the co-founder's grade is labelled as the co-founder's.

> **Re-recorded 19 Dec 2026 (founder's run, 64 cases): 60/64 (94%), target 90%: passed.** Misses: 42 and 119 (invalid tool call, as before) and the two new rules cases, 43 "Meri dukaan ke rules kya hain?" and 44 "Udhaar ki limit kitni rakhi hai humne?", where the model called no tool instead of `show_shop_rules`. Report `venture/product/evals/reports/connector-2026-12-19.md` (on her laptop).
>
> *Earlier note:* `show_shop_rules` was added (step 39), so the connector eval must be re-recorded with 64 cases (`npm run connector-eval`) once Groq's daily limit allows. The 60/62 score above is for the tool list before that change.

## What I did *(yours: rewrite from these facts)*

- Eval set: `venture/product/evals/connector.jsonl` (42 requests) + `evals/intents.jsonl` (20, from step 38) = 62; scored by code in `src/evals/connector-score.ts` (tool, arguments, screen, confirmation).
- Run: `npm run connector-eval` (Groq free plan, made-up shop). First run 17 Dec: 51 calls refused by Groq's rate limit (429), nothing recorded; the script now waits and resumes (commit 0617ffb).
- Client matrix: `venture/product/docs/client-matrix.md`. Real check: the connector worked in Claude and ChatGPT on 17 Dec (`venture/evidence/connector/`).
- Gap against the checklist: the step asks for the Claude API's MCP connector; we use Groq (free), a default kept from step 21 and logged.

## Dr. Gilsdorf rounds

Round 1 (co-founder's grade, 17 Dec 2026): **6/10**: no recorded live score yet; the eval runs on Groq, not the Claude API's MCP connector; real-client tests in Claude and ChatGPT are a plus. Round 2: ⏳ after you close a gap.

## Latest eval score

**60/62 (97%), target 90%: passed.** Live run by the founder, 17 Dec 2026, Groq free plan, made-up shop; her terminal output, report at `venture/product/evals/reports/connector-2026-12-17.md` (on her machine until she commits it).

The two misses, both "Aaj kitni entries hui?" (#42, and #119 "... screen par"): the model wrote a broken tool call every time (Groq answered 400 `tool_use_failed`). Since commit bf98cf6 the script counts that as a miss (`invalid_tool_call`) instead of a script failure, so the score isn't flattered. Not yet fixed: the tool descriptions for a "how many entries today" question.

## Practice

Practice: 8 of 11 (founder, without AI, 14 to 15 Dec 2026; `venture/docs/practice-scores.md`)
Missed: 1, 2, 3 (D4, D4, D4)

## What I would do differently (founder, 18 Dec 2026, her words)

Agli baar Claude API par connector banaungi aur eval ke 62 sawalon ko dobara chala kar 100% result ki koshish karungi.

## Reflection (founder, 17 Dec 2026, her words)

- **What I learned:** Code-based scoring se har test ka result clear aur repeatable hota hai. AI judge ke apne opinions ki wajah se scoring change ho sakti hai.
- **What was hard, and how I got past it:** Groq ki token limit ki wajah se eval beech mein ruk gaya. Is se mujhe seekhne ko mila ke free plans ki limits ko dekh kar testing plan karni chahiye.
- **What I will learn next on my own:** Main aage Claude API connector ki requirement aur Groq ke free-plan alternative ko samajhna chahti hoon.
