# Tiny worker (step 2)

The smallest true AI Worker for Ledger Desk: one model call in a loop, one tool (`lookupCategories`, a made-up kiryana shop's chart of accounts), a five-turn cap, a five-cent cap and a trace of every call. All data is made up.

| File | What it is for |
| --- | --- |
| `src/tools.ts` | The tool: its description and schema (what the model sees) and the code that runs it |
| `src/worker.ts` | The agent loop and the two caps |
| `src/cost.ts` | Price list and the cost of one call |
| `src/run.ts` | One real run: writes `trace.json` and saves the answers to `test/fixtures/recorded-run.json` |
| `test/worker.test.ts` | Tests that replay saved answers: no key, no network, no cost |
| `src/prices.ts` | Step 6: one price list for every model, with the date it was read (`cost.ts` uses it) |
| `src/openai-compatible.ts` | Step 6: the free route. The same loop on any OpenAI-compatible API (Groq's free tier) |
| `src/answer.ts` | Step 6: reads the code (or ASK) at the start of an answer; the code check |
| `golden/cases.jsonl` | Step 6: twenty made-up bank lines; five held out; right answers set by the founder and the expert |
| `golden/tests.mjs`, `golden/check-category.mjs` | Step 6: load the cases for Promptfoo; the code assertion |
| `provider.ts` | Step 6: the worker as a Promptfoo custom provider (anthropic, openai-compatible or fake) |
| `promptfooconfig.yaml` / `.free.yaml` / `.wiring.yaml` | Step 6: paid route (Claude), free route (Groq), and a no-network wiring check |
| `scripts/report.mjs` | Step 6: Promptfoo results to `eval-report.md` |
| `test/eval.test.ts` | Step 6: the code check, the loader, the free route and cost, with no key |

How to run the eval: `scripts/README-eval.md`.

```powershell
npm install
Copy-Item .env.example .env   # then put your key in .env
npm start                     # one real run, costs well under five cents
npm test                      # no key needed
```

The chart of accounts is a teaching draft, not an accounting rule: a qualified accountant checks any chart a real customer relies on.
