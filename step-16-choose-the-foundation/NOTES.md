# Step 16: Choose the Foundation

**Done when:** "i use to build worker in 2 types, test chalaya, calculate kia , aur foundation chun li." (founder, verbatim, 12 Dec 2026)

> **Context:** started 12 December 2026, after the Idea gate decision "start as a service first". This step is build work that serves the pilot. Made-up records only.

## Progress

- **Spec** (`venture/product/spec.md`), written by the founder one question at a time: the one question "Aaj kitni entries hui?"; all five failure cases ("sab"); "aaj" means the business day, shop opening to closing (b), with a default cut-off of 4 AM Karachi time.
- **Failure tests first:** 7 tests in `venture/product/test/`, seen failing ("Cannot find module"), then `src/count-entries-today.ts`. 7/7 pass.
- **Neon** (founder's yes, 12 Dec 2026): Claude created the project `ledger-desk` (`solitary-truth-63739071`) through the Neon connector, on the free plan in Singapore (`aws-ap-southeast-1`, the closest region Claude chose), Postgres 17, database `ledger_desk`. It has two branches: `production` (the default) and `dev`. No connection string or password went into chat or the repo.
- **Foundation A, Pi Durable** (`agents` 0.35.1, `pi-durable` and `pi-ai` 1.8): `src/pi/worker.ts`, with one read-only tool declared replay-safe and the company passed in from the session. Tests on recorded (faux) model answers, no key: it answers with the signed-in shop's count. **Killed mid-run:** the process was closed while the tool was running. The first ask got "Harness is closed" and no answer. Reopened on the same SQLite file and resumed, the tool ran again (2 calls in total, which is allowed because it's read-only) and the question was answered **once**. 9/9 tests pass. The Durable Object wrapper and the live Groq run are still to come.
- **Foundation B, OpenAI Agents SDK** (0.23): `src/openai/worker.ts`, with the same tool and instructions, and tests on a recorded model (no key). **Killed mid-run:** the run was aborted during the tool call. Nothing was stored, so asking again started from the beginning: 3 model calls instead of 2, and the first call was paid for twice. The SDK keeps the run in memory, and resuming would need our own store.
- **Live run on Groq** (`npm run live`, both foundations, tokens printed): written and wired; it reached the network step here without a key. The founder runs it on her laptop with her key in `.env`.
- **Live run 1 (founder's laptop, 12 Dec 2026, Groq free, gpt-oss-20b):** 11/11 tests pass on Windows. Pi Durable answered with the right number but garbled text, "Tirif. (3)". It used 452 tokens in and 41 out, $0.0000916 at list price (paid $0 on the free tier). The OpenAI Agents SDK run failed: Groq rejected the empty tool schema ("'required' present but 'properties' is missing"). **Fixes:** the instructions now ask for the exact sentence "Aaj N entries hui."; the Agents SDK tool now sends a schema without `required`. Run 2 is next.
- **Live run 2 (12 Dec 2026):** both answered "Aaj 3 entries hui." Pi Durable used 495 tokens in and 56 out (25 of them reasoning), $0.000104 at list price, about Rs 0.03. The Agents SDK's token use wasn't printed in this run; the script now prints it.
- **Golden check** (`npm run golden`): five made-up cases (a normal day, zero entries, another shop plus yesterday, a deleted entry, a question that also asks about yesterday). Scored by code against the exact sentence, on gpt-oss-120b (main) and gpt-oss-20b (economy; the cheapest chat model on Groq), switched only through the model setting. **Run on the founder's laptop (12 Dec 2026):** both models scored 4/5 and both failed g5. The fault was in Claude's key, not in the models: a 2 AM record belongs to yesterday under the 4 AM cut-off, so the right answer is 2, which is what both models said. With the key fixed, both score 5/5. 120b costs $0.000241 a question and 20b $0.000138. Live run 3: Pi used 509 tokens in and 70 out; the Agents SDK made 2 requests with 559 in and 132 out. The memo draft is `venture/docs/foundation-memo.md`, and the choice is the founder's.
- **19 Dec 2026, an earlier run the same day:** gpt-oss-120b 3/5 (g2 and g4 "UNANSWERED: model_error": Groq returned an error, not a wrong answer); gpt-oss-20b 5/5. The run below is the later one.
- **Re-run 19 Dec 2026 (founder's laptop, Groq free plan):** gpt-oss-120b 5/5 right, $0.000251 a question at list price; gpt-oss-20b 5/5 right, $0.000155 a question. The economy model still matches the main model on all five.
- **Done (12 Dec 2026):** both foundations killed mid-run; the economy model scored on five golden questions; `venture/product/CLAUDE.md` with the pinned versions; `foundation-memo.md` with the founder's choice (A) in her words.
- **Cloudflare budget alert:** the founder reports it is set ("yes laga dia hai", 12 Dec 2026). This closes the item that had been open since step 5. No account details were shared.
- **Deferred to step 18:** the Durable Object wrapper for the Pi worker.

## Reflection (founder's words, verbatim, 12 Dec 2026)

- What I learned: "maine seekha k pi or openai sdk k sath kese worker build kia jata hai"
- What was hard and how I got past it: "step ko smjhna mushkil tha lakin maine koshish ki"
- What I will learn next on my own: "aage mai seekhungi k next kia kaam hoga or kis tareeqe se"

## Practice questions

**Score: 8 of 11.** Wrong: Q5 (Domain 4), Q9 (Domain 4), Q11 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
