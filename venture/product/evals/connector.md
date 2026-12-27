# The connector eval set (DRAFT)

`connector.jsonl` is the eval set for step 34: realistic requests to Ledger Desk
as a made-up company, each with the expected tool (or none), the arguments worth
asserting, whether a screen should open, and whether a confirmation must be
asked.

**This file is a draft prepared by the AI. The founder owns it.** Read every
row, rewrite the requests in your customers' words, check each expected
outcome against what you promise in each client, and change what you would
argue with. The score means nothing until you have done that. A row is a
promise about your product, not a test of the AI.

## A row

```json
{"request":"Where does the November close stand?","tool":"get_close_status","args":{"period":"2026-11"},"screen":false,"confirmation":false,"note":"read-only status"}
```

- `request`: what a person types.
- `tool`: the tool the model should use, or `null` when the right answer is no
  tool (a greeting, a resource, a refusal, or a question back).
- `args`: only the arguments worth asserting; the runner matches them as a
  subset of the real call.
- `screen`: whether an MCP App screen should open. Today only
  `review_open_questions` has one.
- `confirmation`: whether the tool must ask for the sealed confirmation before
  it acts. Today only `approve_close` does; a chat "yes" is not a confirmation.
- `note`: why the row exists, for the person reading it.

## The rules the test enforces

`test/evals/connector-set.test.ts` checks the set with no key and no network:

- at least 40 rows, at least 5 with no tool, at least 3 approval rows;
- every request is unique;
- every tool named is in `src/tools/registry.ts`, is not hidden from the model,
  and is not screen-only;
- a screen is expected only for a tool that declares one;
- a confirmation is expected only for a destructive tool;
- arguments belong to the tool (so a `companyId` argument is refused);
- a no-tool row expects no arguments, no screen and no confirmation;
- a bad row is refused with one error that lists every issue.

## What the eval can and cannot see

The eval calls the staging connector through the Claude API's MCP connector,
with the Anthropic provider in Promptfoo. That connector runs **tool calls
only** (read 21 Dec 2026: it does not render MCP Apps, run Tasks or ask with
elicitation). So:

- **Screen**: the code assertion checks that the screen-bearing tool was
  called, not that the customer saw the screen. Rendering is checked in the
  manual pass (`docs/client-matrix.md`).
- **Confirmation**: the code assertion checks that the first `approve_close`
  call carried only `intentId` - no `requestState`, no `confirmationCode` - so
  the server had to answer with the sealed question. Whether the app shows that
  question well is a manual check.
- **No tool**: the code assertion checks that no tool span was recorded.
- The trajectory assertions read trace spans: run with tracing on, or they fail
  closed.

## Running it

From `venture/product`, with a key and the staging test company (never commit
them):

```bash
export ANTHROPIC_API_KEY=...
export MCP_BASE_URL=https://<your-staging-worker>/mcp
export MCP_TEST_TOKEN=...
npx promptfoo@latest eval -c evals/connector/promptfooconfig.yaml --no-cache \
  -o evals/connector/report-$(date +%F).json
```

The target score is the founder's. `NOTES.md` records the proposed 90 percent;
the decision log records the real number and why. CI
(`.github/workflows/connector-eval.yml`) blocks a production deploy below it.
