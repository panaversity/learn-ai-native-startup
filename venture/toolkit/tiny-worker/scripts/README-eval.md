# Step 6 eval: how to run it (Windows PowerShell)

All commands from `venture\toolkit\tiny-worker`.

```powershell
npm install
npm test                    # 16 tests (4 worker, 12 eval), no key, no network
```

1. Fill every `expected` in `golden\cases.jsonl` with your expert (see `golden\EXPERT-SHEET.md`). The eval refuses to run until you do.

2. **Free route (recommended, $0):** make a free Groq account, create an API key, put it in `.env` as `GROQ_API_KEY=...` (copy `.env.example` first). Check Groq's model list: if `openai/gpt-oss-120b` or `openai/gpt-oss-20b` has been retired, change the model names in `promptfooconfig.free.yaml` and `src\prices.ts`.

```powershell
$env:PROMPTFOO_DISABLE_TELEMETRY = "1"
npx promptfoo eval -c promptfooconfig.free.yaml --env-file .env -o results\visible.json
npx promptfoo view           # the results view the step asks you to look at
# Only at the very end, once:
$env:HELD_OUT = "1"; npx promptfoo eval -c promptfooconfig.free.yaml --env-file .env -o results\held-out.json; Remove-Item Env:HELD_OUT
npm run report               # writes eval-report.md
```

3. **Paid route (Claude, costs money):** same commands with `-c promptfooconfig.yaml` and `ANTHROPIC_API_KEY` in `.env`. Twenty cases on Opus 5.5 and Haiku 5.5 plus a Sonnet judge is a few US cents; set a spending limit first.

4. Fill `src\prices.ts` list prices for the Groq models (from Groq's pricing page, with the date), so "at list price" in the report isn't "unknown".

`results\` is git-ignored; `eval-report.md` is the file you commit.
