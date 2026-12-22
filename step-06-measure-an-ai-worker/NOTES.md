# Step 6: Measure an AI Worker

**Defence 1 recording:** https://youtu.be/5sY_8p6_B4U (unlisted, recorded 11 December 2026)

**Done when:** `venture/toolkit/tiny-worker/golden/cases.jsonl` has twenty made-up bank lines with right answers set by me and my founding partner, five held out; Promptfoo runs the worker on two models side by side, checks the category with code and only the reason with a judge; `eval-report.md` gives each model's score, its failures, its held-out score on its own, and the cost per case and per job; this file says which model I'd choose and why; and Defence 1 is recorded and a second AI has reviewed the work.

> **Status: the eval is built and its wiring is proven; the measurement itself is the founder's.** Claude wrote the cases (without answers), the eval, a free route and the report script, and checked everything with no key and no network (10 December 2026). No real model has been called: there is no API credit, and the right answers must come from you and your partner. Both are on `FOUNDER-TODO.md`.

## Cost: zero on the free route

The step expects two Claude models. With no Anthropic credit, Claude added a **free route** that runs the *same* worker loop on any OpenAI-compatible API, set up for **Groq's free tier** (no card) with two sizes of the same open model (`gpt-oss-120b` vs the cheaper `gpt-oss-20b`), and Groq's bigger model as the free judge. On a free tier you pay $0, so the report also has an "at list price" column: what the same tokens would cost once you pay. Groq's list prices are **not filled in** (Claude couldn't read them from Groq's site): fill them in `src/prices.ts` with the date. The paid Claude route (`promptfooconfig.yaml`: Opus 5.5 vs Haiku 5.5, Sonnet 5.5 as judge) is ready for when you have credit; twenty cases would cost a few US cents. Your decision on route is in the decision log.

Free-route caveat to say out loud in the defence: the judge is from the same family as one of the models it grades, which can flatter that model. The category score is not affected (code checks it).

## The README's prompts, one by one

**1. Start a new session.** *Asked:* read the brief and the step 5 notes, list what each of us does and the commands needing permission. *Did:* read them. Commands needing your permission: `npm install` (adds Promptfoo), `npx promptfoo eval` (calls a model API: free on Groq, paid on Anthropic). *Why:* an eval calls models in a loop, so it's where an unnoticed bill can start. *Say:* "An eval spends money on every run, so I know which route it's on before I press enter."

**2. Write the golden set with your expert.** *Asked:* twenty cases for categorizing a bank line (fifteen common, three awkward, two costly), all made up, `expected` left empty, five held out; the founder and expert fill every answer. *Did:* `golden/cases.jsonl`: c01 to c15 common (flour, ghee, rice, sugar and pulse suppliers, rent, helper's pay, electricity and gas, bags, transport, card sales, small running costs), a01 to a03 awkward (cash deposited from the galla, an udhaar customer paying back, a line with no name), k01 and k02 costly (an ATM withdrawal that may be for home, a school fee). Each says why it's there. Held out: c04, c10, c14, a03, k01. **Every `expected` is empty.** `golden/EXPERT-SHEET.md` lists the codes and six questions for your partner, because the made-up chart has real gaps: no card sales, no "customers owe us", no drawings account. *Why:* the expert's answers are the standard; if the AI wrote them it would be grading itself. *Say:* "The cases are made up, but every right answer came from my partner and me, not from the AI."

**3. Build the eval.** *Asked:* Promptfoo with `promptfooconfig.yaml` and `provider.ts` (the worker as a TypeScript provider), the visible cases from `cases.jsonl`, a code assertion for the category, a model-graded rubric (sound, weak, wrong) only for the reason, cost from tokens and published prices in one `prices.ts` with the date, a script that writes `eval-report.md`, one run and the results view. *Did:*
- `provider.ts` runs the whole step 2 loop per case (tool call, answer, caps) and returns tokens, cost and why it stopped.
- The prompt asks the worker to start with the 4-digit code, or **ASK** if it would need to ask the owner. ASK is a valid right answer, so a case like the school fee can expect "ask first".
- Code check: `golden/check-category.mjs` (exact code or ASK). Judge: an `llm-rubric` on the reason only, SOUND / WEAK / WRONG, pass only on SOUND.
- `golden/tests.mjs` loads the cases, skips held-out ones unless `HELD_OUT=1`, and **refuses to run while any answer is empty**.
- `src/prices.ts` (one price list, read 9 December 2026; `cost.ts` now uses it), `scripts/report.mjs` (score, held-out score in its own column, every failure with the worker's answer and the right one, tokens and cost per case, cost per job, list price).
- Tests (`test/eval.test.ts`, 12 new, no key): the code check, that an amount mid-answer isn't read as a code, the loader's refusal and held-out split, that the judge is used only for the reason, the free route's translation, and cost. **16 of 16 pass; typecheck clean.**
- **Wiring check** (`promptfooconfig.wiring.yaml`, a fake model and four *synthetic* cases): Promptfoo ran both "models", the report came out with the held-out column separate. Synthetic, so it proves the plumbing, not the worker.
- The real run and `npx promptfoo view` are yours, after the answers are filled in.
*Why:* code where code can decide (cheap, exact, never moody); a judge only for what code can't. *Say:* "Code checks the category; a judge only grades the reason, because a reason can't be checked with an equals sign."

**4. Compare a cheaper model.** *Asked:* a cheaper model side by side, then the held-out cases for both, and a comparison in the report; Claude says what it would choose and what would change its mind, the founder decides. *Did:* both configs already run two models side by side; the report has the comparison table and a blank "Comparison and choice" section for you. *Claude's view, to argue with once the numbers exist:* for categorizing a bank line I'd expect the cheaper model to be close on the common cases and worse on the awkward and costly ones. If the cheaper one gets **any** costly case wrong (books a school fee as a shop expense), I'd pay for the bigger one, because one wrong entry costs more trust than the price gap. Evidence that would change my mind: the cheaper model getting both costly cases right and the held-out score within one case of the bigger model. **You decide.** *Say:* "I chose the model on the costly cases, not on the average."

**5. Prepare your defence.** *Asked:* up to five minutes: the worker runs; one call from its trace with its cost worked out aloud; one test or case that failed and what you changed; one thing Claude wrote that you changed or refused. *Did:* a script outline is below; the recording is yours.

**6. Talk it through with your co-founder.** *Asked:* which number worries an investor and which a customer; what quality bar before charging. *Claude's opening position (to challenge you with, in the session):* an investor worries about cost per job times jobs per shop per month against Rs 500 a month; a customer worries about the costly cases only. Don't set the bar at whatever score you get: set it before the run. A bar Claude would argue for: **every costly case right (or ASK), and at least 13 of 15 common cases right**, because the owner says yes before anything is posted, so a wrong common suggestion costs a tap but a wrong costly one costs trust. *Say:* "I set the quality bar before I saw the score."

**7. Improve, check and commit.** End-of-step round below. Second-AI review, committing, tagging and pushing are yours.

## On my laptop (Windows, Node v24.18.0)

- 11 December 2026: `npm install`, `npm test`: **16 of 16 pass** (4 worker, 12 eval), no key.

## The right answers (11 December 2026)

- I sent the twenty made-up lines and six questions to my founding partner on WhatsApp. His reply (real, from his phone, pasted unchanged, confirmed by me) is now in `golden/cases.jsonl`: each `expected` is his code or ASK, each `expert_note` quotes his reason.
- Before that, I tried answers from an AI agent I built and named after him. I set those aside: an AI can't set the standard an AI is graded on. The agent guessed codes on a02 (customer wallet payment), a03 (payment with no name) and k01 (ATM cash), where my partner said **ASK**. That gap is the reason the expert sets the answers.
- His chart answers (card sales are sales, 4000; cash deposit moves 1000 to 1010, not income; add a receivables account; ATM has no rule, ask; add a drawings account; keep packaged goods separate) are a PENDING decision in the decision log.
- After I added 1100 (customers owe us) and 3100 (drawings) to the made-up chart, he answered a follow-up: k02 (school fee) is now **3100**; a02 stays **ASK** ("galat jagah daalne se poochna behtar hai, warna sale do dafa gin li jayegi").
- Claude fixed one test that had depended on the real answers being empty: it now uses its own synthetic file. 16 of 16 pass; the loader gives 15 visible and 5 held-out cases.

## My quality bar (set 11 December 2026, 17:14 Pakistan time, before any real run)

For the AI worker, against my partner's answers:
1. Costly cases (k01 ATM, k02 school fee): **0 wrong**.
2. Common cases (c01 to c15): **15 of 15 right**.
3. Where my partner said ASK, a guessed code is a **fail**.

(Claude wrote these three lines from my short reply and I confirmed each one with "yes". No model had been run on the real answers yet.)

## Run 1: visible cases, category only (11 December 2026)

- First try with the judge on: 6 judge calls to `gpt-oss-120b` timed out (Groq free-tier limit at 4 calls at once), so some cases were marked failed even with the right code (c02). Rerun with `NO_JUDGE=1`, one case at a time, 1 s apart: no errors.
- **gpt-oss-120b: 10 of 15.** Wrong: c03 ghee supplier → 4000 (a sale, for money going out); c15 bulbs and cleaning → 6010; a01 cash deposit → 4000; a02 customer wallet payment → 4000 (expected ASK); k02 school fee → ASK (expected 3100).
- **gpt-oss-20b: 11 of 15.** Wrong: c13 card sale → 4010; a01 cash deposit → 6090; a02 customer wallet payment → 4010 (expected ASK); k02 school fee → 6090 (a household cost booked as a shop expense: the error my partner warned about).
- **Against my bar:** both fail. Costly k02 wrong on both (20b booked it as a shop expense; 120b asked instead of 3100); common cases not 15/15 on 120b (c03, c15); 20b's common misses c13; both guessed a code on a02 where the answer is ASK.
- **Claude's reading of why (a hypothesis to test, not a finding):** the worker's instructions say "if none fits, suggest Other shop expenses" and never mention ASK or drawings, and the model may look up only one kind of account (expense) and never see 1100 or 3100. That points at the worker's instructions, not only the model.

## What I changed after run 1

- I chose to fix the worker's instructions first, then add a third model only if still below the bar (decision log). Claude rewrote the system prompt in `src/worker.ts` (v2) as five general rules from my partner's answers; v1 is described in a comment above it. Risk I accept: rules written after seeing the visible failures can fit those cases only; the held-out run at the end will show it.

## Run 2: visible cases, instructions v2, category only (11 December 2026)

- **gpt-oss-20b: 13 of 15.** Right now: k02 school fee → 3100, a02 wallet → ASK, c13 card sale. Wrong: c08 plastic shoppers → ASK (expected 6040: an extra question, costs the owner a tap); a01 cash deposit → 1010 (expected 1000).
- **gpt-oss-120b: worse.** It now answers ASK on plain supplier and running-cost lines (c01, c03, c07, c08, c11, c15) and on k02, and gave 4010 on c13 and a02. v2's "ASK when unsure" made the bigger model over-ask.
- **Against my bar:** 20b passes the costly case and the ASK case in the visible set, but not 15 of 15 common (c08). 120b fails clearly. So, as I decided, a third model comes next.
- **a01 note:** a bank line is already the bank account's side, so its category is the *other* account; my partner said the money moves "1000 se nikal ke 1010 mein", so the other side is 1000 (cash) and the key stays 1000. 20b answered with the bank account itself.

## Run 3: three models, instructions v2, category only (11 December 2026)

- **gpt-oss-20b: 13 of 15** again, but different misses: c12 sugar dealer → ASK, a01 → 1010 (last run it was c08). Costly k02 (3100) and ASK case a02 right again.
- **gpt-oss-120b: 6 of 15.** ASK on most supplier lines and on k02; 4010 on c13 and a02; 1010 on a01.
- **qwen3.8-27b: 9 of 15.** c03 → ASK, c13 → 4010, and 4 cases (c06, c15, a01, a02) errored: Qwen misspelled the tool's name ("lookCategor...", "lookupcateg..."), and Groq refused the call. Counted as failures.
- **What this shows:** none meets my bar. gpt-oss-20b is the best and the most consistent on what matters most (the costly case and the ASK case), but its common-case misses move from run to run, so one run is not a measurement; a model's answers vary. Qwen isn't reliable at calling tools here.

## Held-out run, once, at the end (11 December 2026, judge on, one case at a time)

From `venture/toolkit/tiny-worker/eval-report.md` (committed by me):

| Model | Visible (run 3) | Held out | Held-out misses |
|---|---|---|---|
| gpt-oss-20b | 13/15 | **4/5** | **k01 ATM withdrawal → 1000** (expected ASK: a costly case); the judge graded its reason WRONG |
| gpt-oss-120b | 6/15 | 3/5 | c04 biscuits → ASK, c14 pulses → ASK |
| qwen3.8-27b | 9/15 | 1/5, then 2/5 after the token-limit fix | first 4 refused by Groq (429); after the fix: c04 → ASK, a03 and k01 misspelled the tool's name |

- **The held-out set caught what the visible set hid:** 20b got every visible costly and ASK case right after v2, but on an unseen costly case (ATM cash, shop or home?) it guessed "cash in drawer". The rules I added fit what I had seen, not the whole job.
- Cost on Groq's free tier: $0 for every run; about 1,330 tokens in and 100 to 750 out per bank line. List prices (Groq's models page, read 11 December 2026, now in `src/prices.ts`): gpt-oss-20b $0.17 in / $0.36 out per million tokens; gpt-oss-120b $0.33 / $0.71; Qwen $0.80 / $4.00.
- **One call's cost, worked out (for the defence):** gpt-oss-20b on c01 used 1,331 tokens in and 324 out. At list price: 1,331 × 0.17 / 1,000,000 + 324 × 0.36 / 1,000,000 = $0.000226 + $0.000117 = **$0.00034** (about Rs 0.1). Averaged over the 15 visible cases, 20b costs about $0.00034 per bank line, 120b about $0.00054. On the free tier I paid $0. (The report table was generated before these prices were filled in, so its "at list price" column says unknown.)
- The reason judge ran only on the held-out set (the visible runs were category-only, to avoid the free-tier timeouts).

## Fixing what was really broken (11 December 2026)

Looking at the held-out run in `promptfoo view`, I separated real mistakes from setup errors:
- **Setup error (fixed):** Qwen's 4 held-out "errors" were Groq refusing the call (429) because the worker asked for up to 4,000 output tokens and Qwen's free limit is 1,000 a minute. Claude made the limit configurable (`maxTokens`, 600 for Qwen) with a test (17 of 17 pass). Qwen's held-out cases are rerun because they were never answered; this is not tuning. **Rerun result: Qwen 2 of 5 held out** (c10 and c14 right; c04 → ASK; a03 and k01 refused again because Qwen misspelled the tool's name, e.g. "lookUpCategories"). Final held-out: 20b 4/5, 120b 3/5, Qwen 2/5.
- **Real model mistakes (not changed):** 120b said ASK on c04 biscuits and c14 pulses; 20b guessed 1000 on k01 ATM. Changing the worker to pass these would spoil the held-out test, so they stay as the result.
- Still a model problem, not fixed: Qwen sometimes misspells the tool's name in the visible run.

## Which model I would choose, and why

No model met my bar. The ranking changed when the key was corrected, so one run is not enough to pick a winner.
*(Replaces my earlier line "gpt-oss-20b was the best model..." after the expert correction of 11 Dec 2026. I picked this wording from options Claude offered.)*
The AI only suggests. The owner confirms every entry before it's saved.
What would change my mind: if the partner reviews 50 real entries and the model matches him on all the costly ones.

*(My choice, 11 December 2026. I picked these three lines from options Claude suggested in the project chat; the wording is Claude's, the choice is mine.)*

## Defence 1 outline (draft by Claude from what happened; say it in your own words, up to 5 minutes)

1. **It runs** (1 min): `npx promptfoo view` in `tiny-worker`; show the three models side by side and the report's summary table.
2. **One call, its cost aloud** (1 min): c01 on gpt-oss-20b: 1,331 tokens in, 324 out; 1,331 × $0.17 + 324 × $0.36, each per million = $0.00034, about Rs 0.1. On Groq's free tier I paid $0.
3. **A failure and what I changed** (1.5 min): run 1, gpt-oss-20b booked the school fee as "Other shop expenses", the mistake my partner warned about. I added a drawings account (3100) on his advice and changed the worker's instructions (v2: ASK when unsure, never default to 6090). Run 2 got the school fee right. Then the held-out ATM case showed my new rules only fit what I'd seen.
4. **Something an AI wrote that I refused** (1 min): the first answer key came from an AI agent I'd built; I threw it out and got the real answers from my partner. He said ASK on four lines where the agent had guessed.
5. **What I'd charge for** (30 s): my bar was 0 wrong on costly cases, set before the run. No model met it, so the AI only suggests and the owner confirms every entry.

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7 | 16 of 16 tests pass with no key; the wiring check ran both providers and wrote the report. Loses a lot until the real run: no right answers yet, no model called, list prices for the free route unknown. |
| Safety and privacy | 9.5 | All twenty lines made up (no real supplier or shop); keys only in `.env` (placeholder in `.env.example`); `results/` git-ignored; the loader refuses AI-filled or empty answers by design. |
| Clarity | 8.5 | One file per job, the free and paid routes side by side, a run guide in PowerShell. The step 2 worker itself is unchanged. |

## Which model I would choose, and why

(founder, 18 Dec 2026, her words) Agar dobara model choose karti to gpt-oss-20b hi leti, kyunke is ne kam resources mein zyada accurate results diye, lekin doosri family ke model se bhi testing karti.

## Second AI review (ChatGPT, 11 December 2026)

I pasted the step into ChatGPT for a strict second review. Its findings, and what I do with each (Claude proposed the decisions; **accept or change: founder**):

| # | Finding | Decision |
| --- | --- | --- |
| 1 | The report's summary is inconsistent: cost shows $0 and the list price "unknown", although `prices.ts` now has Groq list prices; Qwen's held-out score shows 1/5 in one place and 2/5 in another (2/5 is the rerun after the 429 error). | Accept. Regenerate the report so the summary uses the list prices and the rerun result. |
| 2 | The quality bar says "common 15/15", but c04, c10 and c14 are held out, so 15/15 on common cases can't be measured from the visible set alone. | Accept. Reword the bar: costly cases 0 wrong across visible and held-out together; common cases counted over all 20. |
| 3 | c13 (POS card settlement booked as 4000 sales) may double-count a sale already recorded when it happened. | Question for the partner. No answer changed tonight. |
| 4 | c03, c04 and c14: buying stock versus paying old supplier dues (rule r11) look alike; the right account depends on facts the line doesn't give. | Question for the partner. No answer changed tonight. |
| 5 | Overfitting risk: held-out cases are near-neighbours of visible ones, so held-out scores flatter the worker. | Accept as a limit. Next step: a fresh set of 30 to 50 cases from real (anonymized) entries, answered by the partner before any run. |
| 6 | Implied: tune the prompt on the held-out failures (k01 ATM). | Reject. Tuning on held-out cases would make them visible cases; the held-out result stays as measured. |


### The partner's answer to questions 3 and 4 (WhatsApp, 11 December 2026, pasted by the founder, word for word)

> Haan beti, card wali sale to counter par usi waqt likh leta hoon. Bank mein jo settlement aata hai woh wohi purana paisa hai jo machine wali company ne baad mein bheja. Nayi kamai nahi hai.
>
> Asal dukaan mein zyada tar supplier ka maal udhaar par aata hai aur payment baad mein hoti hai. Atta, cheeni aur cold drinks agency wale aksar hafte ya mahine ka hisaab lete hain. Isliye IBFT wali payment aam taur par purana udhaar chukana hoti hai, naya maal nahi. Pakka sirf supplier ki parchi ya bill dekh kar pata chalta hai.

What it means for the answer key: c13 (expected 4000 Sales) is wrong by his own rule, because the sale was already recorded at the counter. The supplier payments c01, c03, c04, c09, c11, c12 and c14 (expected 5000 or 5010, buying stock) are usually paying old dues (2000 Suppliers owed), and only the bill settles it. **Pending the founder's decision; no expected answer changed yet.** Any change is an expert correction: the old key and old scores stay in these notes, and every model is re-scored against the new key. These treatments are still a draft until a qualified accountant checks and signs them.

### Expert correction applied (founder's choice on a card, 11 December 2026)

Changed in `golden/cases.jsonl` (old answer kept in `expected_before_correction`): c01, c03, c04, c09, c11, c12, c14 from 5000/5010 to **ASK** (no bill on the line); c13 from 4000 to **1200**, a new account "Card money due from the POS company" added to the chart. The worker's instructions were not changed.

**Re-score of the recorded answers** (same runs, new key; computed by Claude from the answers in `eval-report.md`, no model called again):

| Model | Visible, old key | Visible, new key | Held out, old key | Held out, new key | Costly cases wrong |
| --- | --- | --- | --- | --- | --- |
| gpt-oss-120b | 6/15 | 7/15 | 3/5 | 5/5 | k02 (school fee) |
| gpt-oss-20b | 13/15 | 9/15 | 4/5 | 2/5 | k01 (ATM) |
| qwen3.8-27b | 9/15 | 6/15 | 2/5 | 2/5 | none wrong, but k01 was an API error |

Limits: no model could answer c13 right, because 1200 wasn't in the chart when they ran, so a fresh run is needed for a fair c13. The held-out cases are no longer clean evidence, because a correction was made after they were seen (the correction came from the expert, not from tuning). The bar result doesn't change: no model has 0 wrong on costly cases, so the AI only suggests. My earlier line "gpt-oss-20b was the best model" was written on the old key; on the new key, 120b scores 12/20 and 20b 11/20.

## Practice questions

**Score: 7 of 10.** Wrong: Q1 (Domain 1), Q2 (Domain 1), Q3 (Domain 1). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

mai dubara karti to jin steps me masla hua usko clearly pooch lete

## Reflection

- **What I learned:** ye seekha k ledger kese bnaya jata hai data ko kese compile kia jata hai
- **What was hard and how I got past it:** eval test bht moshkil lag rhe the; ek ek case chala kar aur error padh kar
- **What I will learn next on my own:** pehle sari cheezain smajh lungi then start krungi
