# The worker that learns (step 43)

> Built by the co-founder on 16 Dec 2026 from the founder's "16a" (the pass bar). **The Launch gate (step 42) is not passed** (two real weeks of the founder audit are still running), so by the academy's order this step comes early: it is built so it is ready, and it learns nothing until real shops answer real proposals.

## What it learns, and from what

One kind of experience today: when the worker guesses that a written name means an existing customer ("Bilal" means "Bilal Sweets?"), the owner's answer says whether the guess was right. Each answered proposal becomes one row in `experience` (accepted, corrected, rejected), inside that shop's own tenant wall. A broken log never blocks the books.

## The loop

| Part | What it does | Never does |
| --- | --- | --- |
| **Dream** (Workflow `Dream`, Mondays 8 AM Karachi, one run per shop and week) | Reads the shop's last 30 days and proposes up to 5 lessons, each citing the entries it came from | Write memory; cite another shop's entries (dropped in code) |
| **Gate, code checks first** | Length, no phone or CNIC-like numbers, no links, evidence must be this shop's; accounting or tax words go to the expert (`needs_expert`), never to memory | Depend on a model |
| **Gate, held-out cases** | 5 of the shop's own answered matches the lesson does not cite; the worker must get **5 of 5** right with the lesson and no fewer than without it (founder's "16a", fixed before any run). Fewer than 5 cases: the lesson waits ("proposed"); not enough evidence is never a pass | Use the lesson's own evidence as a test |
| **Gate, judge** | A different model from the proposer (enforced in code) checks the lesson is about this shop, not an accounting rule, supported by its entries | Judge its own lesson |
| **A person approves** | `POST /admin/lessons` (ADMIN_TOKEN): list, approve, reject; audited in the shop's log | Approve a lesson the gate did not pass |
| **Memory** | Approved lessons, versioned, with the candidate and evidence they came from; scope is always one shop | Become shared across shops |

A way of working that recurs (a procedure, or anything that sounds like an accounting rule) is marked `needs_expert`. The founder copies it into `venture/ksor/` as a **draft** for the partner and the accountant; only their approval admits it. The worker never approves its own procedure.

## Models

- Proposer: the cheapest model that passes `npm run dream-qualify` (the old default `llama-3.1-8b-instant` returned 404 on 17 Dec). Run 1 on 17 Dec: no model qualified; see below.
- Worker: `MODEL_ID` (the same model that serves shops).
- Judge: `llama-3.3-70b-versatile` by default, which must differ from the proposer.

Qualifying runs: see the dated sections at the end of this file.

## Who decides

- The pass bar 5 of 5: **the founder ("16a")**.
- A person approves every lesson, and that person is the founder through the admin route: **the co-founder's default, for her to confirm or change** (an alternative is that each shop's owner approves their own lessons in WhatsApp).

## Tests

`product/test/learning/learning.test.ts` (13 tests): the door records experience once; Dream proposes only and drops another shop's evidence; the gate passes 5 of 5, fails on the judge, refuses a self-judge, waits with fewer than 5 cases, code checks catch a phone number and route a tax rule to the expert; only a passed candidate is approved; shop B never sees, searches or approves shop A's lessons. Also in the deletion plan (`memory`, `lesson_candidates`, `experience`) and the forced-RLS test that covers every company table.

## Evidence still needed (honest gaps)

- No real lesson exists yet: it needs real corrections from pilot shops.
- `npm run dream-qualify` has run once without a qualifying model (17 Dec); the Promptfoo draft (`product/evals/lessons/`) have not been run.
- Lessons are not yet read by the WhatsApp worker when it guesses a name. That is step 44's typed name-matching tool, which will take the shop's active lessons as input.

## Qualifying run 1 (17 Dec 2026, founder's machine, made-up shop, Groq free plan)

| model | proposed | code ok | gate |
| --- | --- | --- | --- |
| llama-3.1-8b-instant | error: HTTP 404 (Groq didn't serve the model to her key) | | |
| openai/gpt-oss-20b | 0 (model answer was not valid JSON lessons) | 0/0 | none |
| openai/gpt-oss-120b | 0 (model answer was not valid JSON lessons) | 0/0 | none |

**No model qualified.** Likely cause (the co-founder's diagnosis, not yet confirmed by a rerun): gpt-oss models reason before answering and that reasoning counts against the 400-token limit, so the JSON was cut off or empty. Changed in commit 4a85f07: 2000 tokens and low reasoning effort for gpt-oss, a bad lesson is dropped instead of the whole answer, the script prints the start of a failed answer, and the 404 model is removed from the default list. Run 2 to follow.

## Qualifying run 2 (17 Dec 2026, after 4a85f07)

| model | result |
| --- | --- |
| openai/gpt-oss-20b | proposed lessons and reached the gate, then the judge `llama-3.3-70b-versatile` answered HTTP 404 (not served to her key) |
| openai/gpt-oss-120b | HTTP 429 (Groq free-plan rate limit) |

No result yet. Changed in 9344e07: the script lists the models her key can use and picks the first served judge from a preference list; a 429 waits and retries up to 6 times. Run 3 to follow.

## Qualifying run 3 (18 Dec 2026, about 01:00 PKT)

Her key could use: gpt-oss-20b, gpt-oss-120b, gpt-oss-safeguard-20b, qwen3.8-27b, allam-2-7b and speech or guard models. No Llama chat model was available, so the script fell back to **gpt-oss-120b as the judge**, and gpt-oss-120b answered 429 ten times (Groq asked for long waits, most likely the free plan's daily limit after the day's connector eval). **No result.** Changed: Qwen 3.8 27B is now preferred as the judge (a different family from the gpt-oss proposer, which also answers the step 6 caveat), Qwen's thinking is hidden from its answer, and a 429 that asks for more than 2 minutes stops at once with a clear message. Run 4 after Groq's daily limit resets.

## Qualifying run 4 (19 Dec 2026, about 15:12 PKT)

Her terminal output, relayed 19 Dec. Worker gpt-oss-120b, **judge qwen/qwen3.8-27b** (the first time a judge other than the worker was served). gpt-oss-120b answered 429 many times, but the script waited and finished.

| model | proposed | code ok | gate |
| --- | --- | --- | --- |
| openai/gpt-oss-20b | 5 | 5/5 | failed, failed, proposed, failed, proposed |
| openai/gpt-oss-120b | 5 | 5/5 | proposed, proposed, failed, failed, proposed |

**Result: no model qualifies.** Both models proposed five lessons that passed the code checks, but no lesson reached "passed" at the gate (3 failed and 2 stayed proposed for 20b; 2 failed and 3 stayed proposed for 120b). The rule is "the cheapest model with a 'passed' lesson qualifies", so step 43's dream stays switched off. This is a real result, not a missing one: the run completed.
