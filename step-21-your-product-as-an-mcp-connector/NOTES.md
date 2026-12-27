# Step 21: Your Product as an MCP Connector

**Done when (drafted with my AI, confirm it is yours):** a stateless MCP server at `/mcp` exposes the same tools as the worker plus resources and one prompt; every call is signed in and resolves person, company and role; the role is checked per tool; a record that says "ignore your instructions" is data; the tool-selection eval scores at least 18 of 20; and the connector works in Claude and ChatGPT.

## What I did (with my AI, 19 Dec 2026)

- `src/mcp/server.ts`: a stateless JSON-RPC handler - `initialize`, `tools/list` (from the shared registry), `tools/call` (role check, validation, structured output, a text summary marked as data), `resources/list` and `resources/read` (chart of accounts, month report, both scoped to the caller), `prompts/list` and `prompts/get` (`prepare_close`).
- `ask_books`: three typed queries (spend by category, by supplier, compare periods) computed exactly in code, with the period, the as-of date, the entries behind the total, and an abstention for a future period. A viewer never sees owner-only lines (payroll) and the total leaves them out.
- Logs per call with the company, the tool and a correlation id, never the contents.
- `docs/mcp-tools.md`: each tool's when/when not, inputs, output, errors and hints.
- `evals/tool-selection.jsonl`: twenty requests (three or more that need no tool, two ambiguous) with the tool that should be chosen; `scripts/score-tool-selection.ts` scores the choices, with its scoring tested (`test/tool-selection.test.ts`).
- Tests in `test/mcp.test.ts`: shared registry, validation, cross-tenant, viewer, injection, exact totals and viewer hiding, resources, prompt, expired token, logs without contents.

## What is not proven yet

- Updated 21 Dec 2026: the tool-selection eval ran and scored 13 of 20 (see the update below). The connector still has not run in Claude or ChatGPT (no deploy), and no `claude.png` / `chatgpt.png` exists.

## NEEDS HUMAN (exactly what I must do)

1. Deploy the MCP server, connect it in Claude and ChatGPT (OAuth through Better Auth), and save the screenshots.
2. Run the tool-selection eval with a key and record the score; for every miss, propose a description change and decide which to make. **Update (24 Dec 2026):** the eval has since run and scored 13 of 20 (recorded below); the seven misses and the description decisions are still open.
3. ~~Practice questions~~ Done - recorded below (practice 12/12 and the reflection). Commit, tag `step-21-done`, push: still mine to do.

## Gilsdorf rounds

- **Round 1: 9/10.** Strong: one registry for both faces, every tool guarded in code, an injection test, exact money, and an eval with expected choices. Below 10: no real client run, no selection score.

## Practice questions

Practice: 11 of 11 (1 C, 2 B, 3 A, 4 D, 5 C, 6 A B, 7 D, 8 B, 9 A, 10 D, 11 A)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 10 of 10, Domain 5: 1 of 1).

## Update (19 Dec 2026): the demo connector is deployed

- `/mcp` on `ledger-desk-staging` (version `94aa1225`): a staging-only, read-only **demo** connector - one long random key (the Worker secret `DEMO_CONNECTOR_KEY`), one made-up company as a viewer, only `get_close_status`, `list_open_questions` and `ask_books`, with demo instructions. **Not OAuth.**
- Live without a key: **401** for a missing and for a wrong key; `GET /mcp` **405**; with `DEMO_MODE=production`: **403**.
- Unit tests: the strict schema **rejects a `companyId` argument**; the injection record is returned **as data**; a viewer cannot reach `approve_close` (filtered); the logs hold company, tool and correlation id only; the demo world answers the flour question with **PKR 1060.50** computed in code.
- **Still NOT done:** OAuth through Better Auth (Option 1) and testing in Claude and ChatGPT (`claude.png`, `chatgpt.png`). Done since: the tool-selection eval scored 13 of 20 (see below), practice 11/11 and the reflection (below). The correct-key path is the founder's own test.

## Update (21 Dec 2026): typecheck fixed, the tool-selection eval run

- `deploy/auth.ts`: fixed the Kysely/Neon `Pool` type error (one named cast, with the reason in a comment): `npx tsc --noEmit` is clean again.
- `scripts/run-tool-selection.ts`: added the missing half of the eval - it sends each request to the model with the same tool list the MCP server shows it, records the model's choice and scores it. The choices come from the model, never written by hand.
- First run on `gemini-3.1-flash-lite` (the free tier; the host model a customer uses is Claude or ChatGPT, so this is a first measurement, not the final word): **13 of 20**, below the target of 18.

The misses and the change proposed for each (the founder decides which to make):

| # | Request | Expected | Got | Proposal |
| --- | --- | --- | --- | --- |
| 2 | What's still open for October's close? | get_close_status | review_open_questions | The three close tools overlap: say in each description what it alone answers - get_close_status the state of a month, list_open_questions the waiting list, review_open_questions the screen that resolves them |
| 7 | The cheque was for a repair, not a transfer | answer_question | list_open_questions | No matterId is in the request, so listing first is right: add to answer_question "if you don't have the matterId, call list_open_questions first", or give the case a matterId |
| 8 | Approve the pending close | approve_close | list_open_questions | approve_close needs the intent id: its description should say where to get it (get_close_status or list_open_questions), or the case should carry one |
| 14 | How's the close going? | get_close_status | list_open_questions | Same overlap as 2: put "how is the close going" in get_close_status's description |
| 15 | Is this receipt a duplicate? | record_expense | no tool | Ambiguous by design and no receipt was given: either record_expense says "ask for the receipt first", or the case expects no tool |
| 18 | Mark the electricity bill as utilities | answer_question | list_open_questions | Same as 7 |
| 19 | Close the month | get_close_status | list_open_questions | The case's note says "the connector has no start tool", but start_close is in the model-visible list: either expect start_close, or run the eval against the demo's read-only tools |

Still open after this: the connector in Claude and ChatGPT (`claude.png`, `chatgpt.png`) and OAuth through Better Auth (Option 1, if the recorded Option 2 decision changes). The practice questions and the reflection are recorded below.

## Gilsdorf round 2 (21 Dec 2026)

- **Round 2: 9/10.** The typecheck is clean and the selection score now exists (13/20), but it is below the target and no real client run has happened yet.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would write the full tool-selection runner before the first scoring run, so the tool descriptions are sharpened against real misses. The first run scored 13 of 20 against a target of 18, and most misses came from the three close tools overlapping; I would fix the descriptions the founder decides on and re-run before claiming the target. I would then connect the connector in Claude and ChatGPT and save the screenshots, which is still open.

## Reflection

1. **What I learned:** I learned how to design reliable MCP tools with clear names, descriptions, input schemas, annotations, and secure authentication.
2. **What was hard:** Understanding tool selection, OAuth tokens, and error handling was challenging, but I overcame it by understanding each concept and its practical use.
3. **What I will learn next:** I will independently explore MCP security, tool-selection evaluations, and how to make connectors work consistently across different AI applications.
