# What a job costs

**Estimated on 2026-12-22, not billed.** Fifty made-up jobs ran through the real worker on a local Postgres (`npm run cost`), with a scripted model. The run counts what a model would read and write. No model was paid and no Neon branch was used, so these are not measured costs yet.

## Fifty jobs

| Kind of work | Jobs | Model calls | Characters read | Written | Cost of one | Cost of all |
| --- | --- | --- | --- | --- | --- | --- |
| Expense, small | 25 | 2 | 14,250 | 253 | $0.014 | $0.35 |
| Expense, unreadable, so it asks | 5 | 2 | 14,235 | 246 | $0.014 | $0.07 |
| Expense, over the limit and approved | 10 | 4 | 31,435 | 321 | $0.029 | $0.29 |
| Matching a month | 5 | 2 | 21,998 | 41 | $0.011 | $0.06 |
| Closing a month of 200 lines | 5 | 5 | 280,068 | 30,949 | $0.217 | $1.09 |
| **All** | **50** | | | | | **$1.85** |

Calls and characters are per job, added up over its calls.

## How it is worked out

- Four characters are taken as one token. Real text can differ by a third either way.
- *Since 2026-12-31 no photo goes to the model, so real costs should be lower than below. Not measured again.* A receipt photo is taken as 1,533 tokens, and is read again in every call of that conversation.
- Price: `claude-sonnet-5-5`, $2 in and $10 out per million tokens.
- **Left out:** the model's thinking, which is billed as writing, retries, and Cloudflare and Neon charges.

## Against step 13

| | Step 13's guess | Now |
| --- | --- | --- |
| Model cost of one month | $0.68 | About $0.77: one close ($0.22) and 40 small expenses ($0.56) |
| Sorting 200 lines | One small call per line | Matched in code; the rest goes in one large call |
| Biggest model cost | Explaining 20 exceptions | Reading receipts, then the close itself |
| Review | $40.00 | Not measured. It still decides the price |

The total is close, but for different reasons. The 40 expenses are a guess. No number in `cost-model/` was changed to "measured", because none is.

## What it shows

1. **The close grows with the month.** The worker writes out every entry, so 200 lines cost about 7,700 tokens of writing. Step 19 should build the entries in code and leave only the unclear lines to the model.
2. **A long chat costs more each time**, because each call reads everything before it. Each job here had its own chat. A real owner's chat won't, so the first real run should measure message 1 and message 40.
3. **A cheaper model may do for receipts.** Step 29 decides that, with an eval.

## To make it real

Put a key in `.dev.vars`, run the same fifty jobs with real receipts and the Neon `dev` branch, and replace this table with the provider's token counts.
