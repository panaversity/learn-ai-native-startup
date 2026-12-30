# Step 00 notes: Readiness Check

## A. Time

- Weekly hours: 3 hours daily, Sunday off (about 18 hours a week).
- Hours in customers' working day: 3 hours from 11 am (about 11 am to 2 pm), which is in small-business owners' working day.

## B. Accounts and money

- Computer: Windows 11.
- AI tool: OpenCode.
- GitHub account: yes.
- Monthly budget: 10,000 PKR per month.

## C. Your venture

- Idea: **B&A Builders and Developers** — a solution for builders and developers covering sales management, accounts and bookkeeping, plus ideas.
- Customer: both — B&A Builders and Developers (own firm) and other builders and developers.

## D. Your partner or committed expert

- My role: founder/builder (the idea and the product are mine).
- Partner/expert: a domain expert in finance (role only; name kept out of the repo). Qualification to confirm.
- Solo or founding pair: solo, with a domain expert in finance.

## Toolkit tests

Plan: take the seven tests one at a time (subagents as independent implementer/checker where the test calls for AI). Pass = skip that toolkit step; fail = do the step.

### 1. Direct Claude Code from a spec and failure tests

**Result: pass.** Wrote `daysOverdue(dueDate, today)` spec and 3 tests by hand (`venture/toolkit/test-01/`). Tests failed first (pass 0, fail 1), then an OpenCode subagent wrote `daysOverdue.mjs` and all 3 tests passed (3 pass, 0 fail). The test file hash was unchanged before and after the subagent (`01914A77…16EE`), so the AI did not edit my tests. I explained every line of the function in my own words.

### 2. Read a short TypeScript file

**Result: pass.** Read `venture/toolkit/test-02/bankTotals.ts` (40-line module from a subagent) without help.

- `parseLine(line: string)` — takes one CSV row string, returns a `BankLine` object `{ date, description, amount }`.
- `parseBankLines(csv: string)` — takes the whole CSV text, removes BOM, splits/trims/filters lines, drops the header, returns `BankLine[]`.
- `totalByMonth(lines: BankLine[])` — takes `BankLine[]`, returns `Record<string, number>` mapping each `YYYY-MM` month to its total `amount`.
- `bankTotals(csv: string)` — takes the raw CSV string, returns the same monthly totals map.
- One way it could go wrong: a quoted description with a comma (e.g. `2026-01-05,"Coffee, latte",4.50`) breaks `line.split(",")`, the amount lands in the wrong column, `Number(amount)` becomes `NaN`, and that month's total becomes `NaN`.

A fresh subagent checked all five points against the code: all right, PASS.

### 3. Branch, commit and push in GitHub Desktop

### 4. Deploy a Worker that reads a Neon table

**Result: pass.** Built a Worker in `venture/toolkit/test-04/` (Cloudflare `cf` project with `@neondatabase/serverless`) that reads the row count of a one-table Neon database (`notes`) and returns `{"rows":2}`. Verified locally with `npx cf dev`, then deployed to `https://test-04.abidgroupkyc.workers.dev/` using `npx cf deploy --secrets-file .dev.vars` from my own terminal; the deployed URL returned `{"rows":2}`. `.dev.vars` is git-ignored (rules in `venture/toolkit/test-04/.gitignore` and the root `.gitignore`), and no connection string is in any non-ignored file (only a placeholder in `.dev.vars.example`). I deleted the Worker (`npx cf workers delete test-04`) and the Neon project (`npx neonctl projects delete round-breeze-53216369`) myself; the URL now returns 404 and `neonctl projects list` is empty.

### 5. Explain an agent loop, a tool and an MCP server

**Result: pass.** My own words (written without help):

1. **model call**: A single request sent to an LLM with instructions, context, and optional tool definitions to get back text or a structured tool request.
2. **token**: The basic unit of text (a word, subword, or character chunk) that a model reads and generates, which determines context limits and billing.
3. **tool**: A concrete function or action outside the model—such as reading a file, querying a database, or calling an API—that the model can ask the host to run.
4. **agent loop**: The repeated cycle where a model receives context, chooses either to call a tool or reply, the harness executes the tool and feeds the result back, and the loop continues until the task is done.
5. **MCP server**: A standardized external service (using the Model Context Protocol) that exposes tools, resources, or prompts to an AI client over a uniform transport so integrations do not have to be custom-wired per model.
6. **AI Worker**: A long-running or background execution process that runs agent loops, handles queued tasks, and calls tools or MCP servers asynchronously without waiting on a live chat session.

Checked against [21.1 What is an agent, in code?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/what-an-agent-is-in-code/) and [17.1 MCP in one picture](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/mcp-in-one-picture/): all six are right. The loop matches the five steps (call, keep the reply, check why it stopped, run the tools, return the results), with my code, not the model, choosing whether a tool runs and when the loop ends. MCP: the AI app (host) asks the server what tools it has (`tools/list`), the model picks a tool, the app sends the call (`tools/call`), the server answers. Note to self: an AI Worker is broader than a background process — it is an agent (instructions, tools, model, memory) that can run live in a chat channel or durably in the background.

### 6. Write an Agent Skill that Claude picks at the right time

**Result: pass.** Wrote `venture/toolkit/test-06/interview-debrief/SKILL.md` myself: a skill with a name, a description saying when to use it (only for turning rough interview notes into a debrief with confirmed, challenged and surprised lists) and when not to (general Q&A, code reviews, meeting action items, hiring scorecards, broad document summaries), plus instructions to ground every bullet in quotes and not invent facts. Tested with three separate fresh AI sessions, each given one request:

1. "In rough customer interview notes ka debrief banao — confirmed, challenged, aur surprised lists mein" (with synthetic rough notes, including a fake contact email) -> the skill loaded and it produced the three grounded lists and dropped the email.
2. "Is Python function ka code review karo aur edge cases batao" -> skill did not load; normal code review.
3. "Is product launch blog post ka 3-line summary likh do" -> skill did not load; normal 3-line summary.

Used exactly once, for the right request.

### 7. Build a golden set and price a model call

**Result: pass.** Wrote five golden cases for "categorize this bank line" in `venture/toolkit/test-07/cases.json` (made-up data): easy (Groceries, Utilities), awkward (Transfer, Bank Fees) and high-stakes (Refund, where Sales Income would inflate revenue and tax). Ran one call per case through `@cf/openai/gpt-oss-20b` on Cloudflare Workers AI with a fixed category list (Groceries, Utilities, Rent, Office Supplies, Sales Income, Payroll, Bank Fees, Transfer, Refund, Other). The model answered all five correctly: **score 5/5**. Tokens from the API responses: **747 input and 513 output** in total. Published price from `cf ai models list`: $0.20 per million input tokens and $0.30 per million output tokens. Cost worked out by hand: input $0.0001494 + output $0.0001539 = **$0.0003033** for the whole run. Checked: score and cost both match.

## Toolkit results

- Tests 1, 2, 4, 5, 6 and 7: **pass**.
- Test 3 (branch, commit, tag and push in GitHub Desktop): done with the commit `step-00: readiness check`, tag `step-00-done` and push that carry this file.
- Self-tests of the two academy skills: both failed on Windows at first (work-checker 47 of 51: its own path and `npm.cmd` checks; practice-questions crashed: a path-separator bug in `answers_file`). These were bugs in the academy's scripts, not in my setup. Fixed in this fork (Windows path display, `npm` lookup, path separators) and synced to `.claude/skills`, `.agents/skills` and the skill zips: work-checker **51 of 51**, practice-questions **41 of 41**. The fixes should go to the academy as an issue.

## Start at

**Start at step 7** (Choose Your Vertical, the start of the Idea milestone). The whole Founder's Toolkit (steps 1 to 6) is tested out.

## Reflection

- What I learned: Spec-driven verification, reading unfamiliar TypeScript, safe secret/resource cleanup, MCP/agent-loop concepts, tight skill descriptions, and token-level eval pricing all matter before scaling a venture like B&A Builders and Developers.
- What was hard, and how I got past it: Windows-specific bugs in the academy's `work-checker` and `practice-questions` scripts (path display, `npm` lookup, and `answers_file` separators) blocked self-tests at first, and I got past them by fixing the fork scripts and re-syncing `.claude/skills`, `.agents/skills`, and the skill zips.
- What I will learn next on my own: Builder and developer workflows for sales management, accounting, and bookkeeping in Step 7 (Choose Your Vertical), plus verifying finance domain rules with a qualified accountant before relying on them.
