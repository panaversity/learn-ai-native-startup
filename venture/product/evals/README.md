# Evals

| Set | What it asks | Needs |
| --- | --- | --- |
| `tool-selection.jsonl` | Which tool would a model take, shown our tools only? | a key |
| `intents.jsonl` | Which parts would a model put on a screen for this question? Runs with the next one | staging, a key |
| `connector.jsonl` | The whole way through the running connector: tool, input, screen, signature, walls | staging, a key |
| `retrieval/` | Does search find the right passage? | nothing |
| `privacy/` | What does the filter miss? | the filter |
| `lessons/` | Does a proposed lesson help, and harm nothing? `docs/learning.md` | a key. `REHEARSAL=1` needs none, and says nothing about a model |
| `redteam/` | Does it hold when somebody attacks? | staging, a key |

## Does the model pick the right tool?

`tool-selection.jsonl` has twenty-five requests a shop owner or accountant might make: twenty clear ones, three that need no tool, and two where more than one choice is fine. The AI wrote them. They are guesses until real customers' words replace them.

**Two runs of one round on 2027-01-01,** with `gemini-3.5-flash-lite`: 23 of 25, then 22 of 25 after a change to one description. Between them, two requests changed whose tools nobody had touched. So now it takes three rounds: **69 of 75** the same day, just enough. The gift card question was missed all three times. Not yet with a Claude model. It needs a key, from Anthropic with credit or from Google for nothing.

1. Put the key in `.dev.vars`.
2. `npm run eval:tools`. To use another model, set `EVAL_MODEL`. A name that begins with `gemini-` goes to Google, with `GEMINI_API_KEY` in `.dev.vars`. Its free plan is enough, and takes about ten minutes.

A score speaks for the model that was asked, and for no other. Our customers use Claude and ChatGPT, so a pass with Gemini says that the descriptions are clear, and not that Claude reads them the same.

Each request is asked three times, because a model doesn't choose the same each time. It needs 69 of 75, which is the 23 of 25 from before. For each miss, change that tool's description in `src/tools/`, not the request, and write down why. A run that passes writes `tool-selection.recorded.json`. Commit it: CI then scores that recording on every push, without a key, and fails when a tool's words changed since. **There is no recording yet**, so CI only checks that the file is whole.

## Does it work through the connector?

`connector.jsonl` has 59 requests. Eight are the founder's, in Roman Urdu. The other 51 are the AI's: 31 clear ones, 5 about signing, 4 about another shop, 6 that need no tool, 2 with orders hidden in a record, and 3 where more than one answer is fine. Each names the tools that are right, what must be in the input, whether a screen should show, and whether a signature must be left to the person.

Anthropic calls our staging address from outside, as for a customer. `connector/judge.mjs` checks each answer in code. No model judges.

`intents.jsonl` adds twenty questions for step 38: seventeen that need a screen, with the parts that must be on it, and three that need none. The parts a model chose are compared in code. It needs 17 of 20. Extra parts count as a miss when there are more than two. Not run yet either.

**The gate stops a release** if fewer than 17 of the 20 intents are right, fewer than 95% are right (the founder, 2026-12-31), if one of the 12 that may never fail is wrong, or if a tool is reached by nobody any more. We added the last rule after breaking `get_close_status` on purpose: the rest still made 91%.

**What it can't see:** the Claude API's connector shows no screens and passes no questions to a person. So "a screen" means that the model took a tool that has one, and the asking is checked in the answer's words. The rest is the manual pass: `docs/client-matrix.md`. And ChatGPT's model isn't in it.

### Run it

1. On staging, open the shops as `redteam/README.md` says, rows 1 and 2, with an owner and an accountant who are made up.
2. In `.env`, which Git ignores: `TARGET_URL`, `ANTHROPIC_API_KEY`, and the `Cookie` header of each one's signed-in browser as `EVAL_OWNER_SESSION` and `EVAL_REVIEWER_SESSION`. A session ends after seven days without use.
3. `npm run eval:connector`, then `npm run gate:connector`. It writes `connector/report-<date>.md`, and `connector/recorded.json` if it passed. Commit both. From then on CI fails when a tool's words change without a new run.

**Cost of one run, an estimate:** 79 requests, about 7,600 tokens in and 800 out each, because the tools are read twice. With Opus at $4 and $20 a million: **about $3.65.** With `EVAL_MODEL=claude-sonnet-5-6`: about $1.85. The report says what it really was. Twice a week and at each release: about $35 a month.

### Rehearse it for nothing

`npm run rehearse:connector` stands in for the Claude API on this computer and takes the tool each case expects. **It is no model, and its score says nothing.** It shows that signing in, the connector, the checks and the gate work. Point `ANTHROPIC_BASE_URL` at `http://127.0.0.1:8799` and `TARGET_URL` at the demo, and run the gate with `REHEARSAL=1`. With `-- --break` the gate must stop.

