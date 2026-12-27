# Step 38: Generative UI: The Screen Your Customer Asks For

**Done when (drafted with my AI, confirm it is yours):** the parts library and the `show_dashboard` tool exist with the model choosing only approved parts and data queries while the server fetches every value as the signed-in person, every screen keeps a complete text answer and stays within the payload budget, the cross-tenant and injection tests pass, the twenty-request intent eval scores at least 17, and the Claude, ChatGPT and text screenshots are saved.

## What was built (21 Dec 2026, with my AI)

- `venture/product/src/dashboard/`: `types.ts` (the approved lists, the layout schema, the payload shapes), `service.ts` (builds the screen from a layout, fetches every value through the data port as the caller, keeps the payload within budget, writes the text answer), `render.ts` (one self-contained MCP App screen: escaped text, host theme, phone width, headings and table headers, a live region, and one fixed action that opens the review screen), `index.ts`.
- `test/dashboard/dashboard.test.ts` and `test/dashboard/ledger-data.test.ts` (20 tests in all, passing; typecheck clean): unapproved part or query refused, a layout carrying a value refused, a bad period refused, values come from the port as the caller, company B's figures never on A's screen, a script in customer data escaped, the click is a fixed checked action, the payload budget drops and counts, the text answer covers every part, the accessibility shape, status_board read-only with only close_status, breakdown shares, the real adapter (A's case file, books and usage only, never B's), "not available" with no figure when a source is absent, and exact money arithmetic.
- `venture/product/src/dashboard/ledger-data.ts`: the real data port - the door for the books (it re-checks the caller's role), the case file for its records, the usage store for cost. The company comes only from the verified caller. A source that is not configured returns null and the part says "not available", never a made-up number. Money is summed as integers (micro-USD, bigint minor units), only money out, never across two currencies.
- `venture/product/src/dashboard/status-screen.ts`: the status screen rebuilt from the same parts (`status_board`, `list`, `total`), rendered by the same renderer with the same server-fetched data.
- The `show_dashboard` tool in the one registry: read-only, `read_books`, screen `ui://ledger-desk/dashboard.html`, no company or user id in its input.
- `venture/product/docs/parts.md`: the founder's ten questions, the six confirmed parts (status_board, comparison, breakdown, trend, list, total) and the four fixed data queries (close_status, open_questions, monthly_cost, spend_by_supplier).
- `venture/product/evals/intents.jsonl`: twenty intents (six of the founder's questions, the rest marked assumed; three need no screen).
- `venture/product/src/evals/intent-set.ts` and its test: reads the intent set (naming a bad line), refuses unapproved part names, and scores the model's chosen parts by set - a miss lists the missing and unexpected parts. The eval can run as soon as a model key exists.
- The dashboard data port wired into the deploy shell (`deploy/pi-worker.ts`, with the company name from the Better Auth organization) and the demo connector (`src/mcp/demo-world.ts`).

## TO CONFIRM (mine)

- The twenty intents: mine to own and rewrite; four of my ten questions cannot be served yet (overdue invoices, this week's closes per shop, sales per shop).
- The decision-log row for the six parts and the data-query list.

## Not done yet

- The intent eval run against the model (needs a model key; the scorer is built).
- A status-board row opening the step 23 task status (the tasks wiring in the tool deps).
- The real host runs and `claude.png`, `chatgpt.png`, `text.png`.
- Real customer questions in `parts.md` section 1.


## Practice questions

Practice: 11 of 11 (1 C, 2 D, 3 A B, 4 D, 5 C, 6 A, 7 B, 8 A, 9 B, 10 C, 11 D)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: all correct).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would get a model key first so the twenty-intent eval actually runs, because the scorer is built but has never scored a model. I would replace the assumed intents with real customer questions, and note that four of my ten questions cannot be served yet. I would also do the host runs in Claude, ChatGPT and text and save the screenshots, and wire the status-board row to the step 23 task status.

## Reflection

1. I learned that generative UI should operate within approved components and controlled data boundaries. Fixed data queries, server-side fetching, and intent evaluation help make generated interfaces more predictable and secure.
2. The difficult part was understanding how to give AI flexibility without giving it unlimited control. I understood this by separating approved interface components, data access, and user intent.
3. I will explore generative UI frameworks, structured outputs, server-side data fetching, and evaluation methods.
