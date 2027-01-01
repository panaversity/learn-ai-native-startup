# Step 02: How AI Workers Work — Notes

**Done when:** `venture/toolkit/tiny-worker/` runs one tool in a loop, keeps a `trace.json` with tokens and cost, stops on the answer, the five-turn cap or the five-cent cap, and its tests pass from a recorded answer with no key — including one test that proves the turn cap.

**Date started:** 2026-12-09

## What I did

- Built `venture/toolkit/tiny-worker/`: strict TypeScript, Node 24, Vitest. No runtime dependency; the real run uses `fetch` on the Messages API.
- One tool, `lookupCategories`, returns a made-up chart of accounts for a made-up bakery. No real business, no customer.
- The loop (`src/loop.ts`) stops on three things: the model's answer, five turns, or a run cost over five cents.
- The trace records each call: number, time, input tokens, output tokens, cost, stop reason, and the tool name and input when the model asked for one.
- Tests run from recorded answers in `fixtures/`, with no key and no network: the tool is called once with the right input, the tool result goes back in the second call, the loop stops on the answer, a fixture that always asks for the tool stops at the turn cap, and a big fixture stops at the dollar cap.
- The key lives only in a git-ignored `.env`. `.env.example` holds a placeholder. The root `.gitignore` already ignores `.env`, `.env.*` and `node_modules/`.

## Checks I ran

- `npx tsc --noEmit`: passes, no errors.
- `npx vitest run`: 7 tests pass (4 on 2026-12-09, 3 more added on 2026-12-22).
- Broke the cap on purpose (turn limit 5 → 3) and ran the tests: the turn-cap test failed with "expected ... to have a length of 5 but got 3". I put the cap back to 5 and the tests passed again.
- Price used: $2 per million input tokens, $10 per million output tokens (`claude-sonnet-5-6`, as of 2026-12-10), kept in `src/price.ts`. The first version used $3 and $15 as an example.
- Real run tried on 2026-12-09 with a key in `.env`: the Messages API answered `400 invalid_request_error` — "Your credit balance is too low to access the Anthropic API." So the code reached the provider, but the account has no credit yet. No `trace.json` was written.

## The six words, in my words

- **Model:** the program that reads text and writes text. It knows nothing about my shop's books.
- **Token:** a piece of a word. The provider counts tokens in and out, and charges for them.
- **Tool:** a function my own code runs when the model asks. Here it is `lookupCategories`.
- **Agent loop:** my code calls the model; if the model asks for a tool, my code runs it and sends the result back; then it calls the model again. It stops on the answer or on a cap.
- **MCP server:** a standard way to offer tools, resources and prompts, so Claude, ChatGPT and my own worker can all use the same tools. I build one in step 21.
- **AI Worker (Digital FTE):** an agent loop made dependable: a job, tools, memory, limits, a reviewer and a known cost per result.

## Limits I set

- Turn cap: 5.
- Dollar cap: $0.05 per run.
- Provider: a workspace with a monthly spending limit, before the first real call. The key stays in `.env`.

## Gilsdorf round: the worker

| Round | Clear | Correct | Small | What changed |
| --- | --- | --- | --- | --- |
| 1 | 8 | 8 | 8 | See the three fixes below. |
| 2, by the AI | 9 | 9 | 9 | The four problems of the review on 2026-12-22, each mended with a test or a stop. Not 10: it had never run on a live model |

- Clear: round 1 mixed the loop and the tool in one file. I split them (`tool.ts`, `loop.ts`, `price.ts`, `run.ts`), so a reader can follow one idea per file, and each file says at the top why it exists.
- Correct: round 1 returned any stop reason other than `tool_use` as an answer, even when the model had sent no text. The loop now also checks that the model really asked for the tool before it runs it.
- Small: round 1 built the trace inside the real run only. The trace now comes out of the loop itself, so the fixture tests check it too.

## Review on 2026-12-22 (by the AI developer, Claude Code)

The founder asked the AI to re-check this step. It found and fixed four problems in the first version:

1. If the model asked for two tools in one reply, only the first got a result, and the API would reject the next call. Now every request gets its result.
2. A cut-off or refused reply was reported as an "answer". It now stops with `incomplete`.
3. The reply limit was 512 tokens, which the model's own thinking could use up. It is now 4,096, and the dollar cap still ends the run.
4. Any model was priced with one example price, so the dollar cap could be wrong. A model with no known price now stops the run before the first call.

The trace also records how long each call took. The turn cap was broken again on purpose (5 to 3): that one test failed and the other six passed; then it was put back.

**Who commits:** for this session the founder told the AI, in chat, to commit, push and tag. This replaces the usual "the AI never commits" rule and is the founder's choice.

## The real run

On 2027-01-01 the founder ran it on their own computer, on `gemini-3.5-flash-lite` with a free Google key: `npm run measure:free` makes this run first. It took two calls and one tool call, stopped on the answer, and would cost $0.000395 at list price. On the free plan nothing was charged. The answer was "Cost of goods sold - Flour". The trace is `venture/toolkit/tiny-worker/trace.json`.

The Claude account from above still has no credit, so the run is on Google's model. The loop, the tool and both caps are the same. `src/gemini.ts` only translates. Of each call's time in the trace, about five seconds are our own wait, because the free plan allows few calls a minute.

**Status on 2027-01-01:** everything is done.

## Practice questions

Practice: 10 of 10

- Score: 10 / 10 on 2026-12-27. I answered on my own, without AI. The answers are in `step-52-know-the-exam/exam/my-answers.md`, and the scorer there checked them.
- Domains of misses: none. Two questions were on domain 1 and eight on domain 4.

## What I would do differently

I would spend more time experimenting with practical examples and testing different scenarios instead of focusing only on understanding the concepts.

## Reflection

- What I learned: I learned how AI Workers operate behind the scenes, how agent loops interact with tools, and why setting proper limits is important. I also understood MCP servers, token costs, and how to make AI Workers more reliable and efficient.
- What was hard and how I got past it: Understanding the agent loop and how tool calls work across multiple turns was a little challenging. I went through the examples and traces to understand the execution flow and how each step connects.
- What I will learn next on my own: I want to explore MCP servers more deeply and learn how to build AI Workers with better tool integration, cost control, and reliability.
