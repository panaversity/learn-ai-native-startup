# Foundation memo (step 16)

> Measurements by Claude and the founder on 12 December 2026, from the one-question worker ("Aaj kitni entries hui?") on made-up records. **The choice in section 4 is the founder's.** Prices at list rates; the founder pays $0 on Groq's free tier today. Rs 276.32 to the dollar.

## 1. Cost of one job (one question answered)

| Foundation | Model | Requests | Tokens in / out | Cost per job | How measured |
|---|---|---|---|---|---|
| **A. Pi Durable** (in a Durable Object) | gpt-oss-20b on Groq | 2 | 509 / 70 | **$0.000112 (Rs 0.031)** | Measured on the founder's laptop, live run 3 |
| **B. OpenAI Agents SDK** | gpt-oss-20b on Groq | 2 | 559 / 132 | **$0.000143 (Rs 0.039)** | Measured, same run; priced at Groq's list rates ($0.17 / $0.36 per million) |
| **C. Claude Managed Agents** | Claude Haiku 5.5 | about 2 | about 560 / 130 (assumed like B) | **about $0.00023 (Rs 0.064)** | **Priced, not run:** standard token rates ($0.10 / $0.50 per million, from the step 13 cost model) plus $0.08 per session-hour of active runtime ([Anthropic, Claude Managed Agents](https://claude.com/blog/claude-managed-agents)), assuming about 5 seconds of session time per question (a guess) |

**With the step 13 job mix** (about 1,000 model jobs a shop a month, mostly entries, each larger than this question), the foundation's own overhead is small next to the model and WhatsApp costs. The difference between A and B is the extra tokens B sent: about 10% more in, and almost twice as many out.

## 2. What each crash did (killed mid-run, during the tool call)

| Foundation | What happened |
|---|---|
| A. Pi Durable | Reopened on the same storage, it **resumed**: the read-only tool ran again (declared replay-safe), and the question was answered **once**. The first process gave no answer ("Harness is closed"). Test: `test/pi-worker.test.ts` |
| B. OpenAI Agents SDK | **Nothing survived.** Asking again started from the beginning: 3 model calls instead of 2, so the first one was paid for twice. Resuming would need our own store. Test: `test/openai-worker.test.ts` |
| C. Claude Managed Agents | Not run. Anthropic hosts the session, so a crash on our side doesn't lose it; but the session, its data and its runtime live on Anthropic's platform, not in our Durable Object and Neon |

## 3. Economy model (Pi Durable, switched only through its model setting)

| Model | Golden score (5 made-up cases, code-checked) | Cost per question |
|---|---|---|
| gpt-oss-120b (main) | 5/5 after the key fix | $0.000241 |
| gpt-oss-20b (economy) | 5/5 after the key fix | $0.000138 |

**Key fix (Claude's mistake):** both models first scored 4/5, failing g5. The key was wrong, not the models. One record was at 2 AM Karachi, which is before the founder's 4 AM cut-off, so it belongs to yesterday. The right answer is 2, as both models said; the first key said 3. The key is corrected in `scripts/golden.ts`, and the models' answers are unchanged.

## 4. The choice (founder)

**A, Pi Durable** (the founder, 12 December 2026): "A, kyunki sasta hai aur crash ke baad dobara paisa nahi lagta. Agar Pi band ho gaya to B." *(This copies the example wording Claude offered, and she accepted it.)*

**The co-founder's case against A (Claude, as the step asks), arguing for B:** (1) Pi Durable is experimental, so its API changes between releases, and a founder with 12 hours a week would fix breakages alone in the middle of a pilot; (2) the cost gap is about Rs 8 a month at 1,000 questions, too small to decide on; (3) resuming after a crash matters for long work, not a 2-second question.

**Her answer, in her own words:** "free wala option sahi hai filhal k lye". When told that A and B are both free on Groq, she kept her choice: "a". **No deeper reason was given.** The choice stands as hers and keeps the academy default. The case against is unanswered: risk (1) is real and should be watched, with the versions pinned in `venture/product/CLAUDE.md`.
