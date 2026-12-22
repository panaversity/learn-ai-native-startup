# Step 21: Your product as an MCP connector (notes)

**Done when:** "maine Ledger Desk ko Claude aur ChatGPT ke liye connector banaya, jis mein AI khud entry pakki nahi kar sakta; owner form mein jawab deta hai."
*(founder, 13 Dec 2026; the co-founder's suggested line, which she accepted: "19 theek, 20 theek, 21 theek")*

> Built 13 December 2026 by the co-founder, on made-up companies only. Not deployed.

## What is built

- **An MCP server** (`venture/product/src/mcp/server.ts`) on the official MCP TypeScript SDK v2 (`@modelcontextprotocol/server` 2.4.0, the version `agents` 0.35 expects). It is served at `/mcp` by Cloudflare's stateless `createMcpHandler` from `agents/mcp/server`, created once at module level (not `McpAgent`).
- **Four tools**, made from the same definitions as the WhatsApp worker: `udhaar_balances`, `udhaar_pending`, `propose_udhaar` and `confirm_udhaar`. None of them takes a company.
- **The model can never confirm an entry by itself.** `confirm_udhaar` has no "answer" input: it asks the person through an MCP form (elicitation) showing the same "sahi hai?" question, and posts only on their yes. This is a choice the co-founder made while building, so it is a question for the founder (see the coordinator's list).
- **Sign-in:** `/mcp` runs the step 20 tenant module first. For now a client signs in with a Better Auth session sent as a bearer token (Better Auth's `bearer` plugin), which is enough for the MCP Inspector.
  - **Claude and ChatGPT need OAuth.** Better Auth's OAuth provider (`@better-auth/oauth-provider`) is not wired yet, so `claude.png` and `chatgpt.png` are pending.
- **Call log:** each call logs the company, tool, correlation id and outcome, with no record contents. A test checks this.
- **Tests:** `test/mcp/mcp.test.ts` has 9 tests, run with a real MCP client over an in-memory link. They cover:
  - tools and schemas;
  - structured output plus a text summary;
  - bad input refused;
  - the person's yes, no or decline;
  - A can't reach B's entries;
  - staff refused;
  - a customer name holding instructions stays data and approves nothing;
  - the log has no contents.
- All tests: 137 pass (18 live Neon tests skipped here).
- **The tool-selection eval:**
  - `evals/tool-selection.jsonl` has 20 requests, written by the co-founder as drafts: 3 that need no tool and 3 ambiguous ones that accept either answer. The founder decides which to keep.
  - The runner is `scripts/tool-selection.ts` (`npm run tool-selection`, with GROQ_API_KEY in `.env`, free plan, about 1 minute).
  - **Not run yet.** This machine can't reach Groq, so it runs on the founder's laptop.
- **`docs/mcp-tools.md`** is the co-founder's draft, written from what's built. The step asks the founder to write it: rewrite it in your own words.

## Pending (needs the founder)

- Rewrite `mcp-tools.md` in her own words.
- Decide on a description change for each of the 3 misses (see the laptop run below).
- The talk-through (five customer requests).
- OAuth for Claude and ChatGPT, then a staging deploy (her yes) and the screenshots.

## Reflection

*(founder, 13 Dec 2026, in her own words)*

- What I learned: "owner ka jawan required hai"
- What was hard and how I got past it: "ye seekha k connector asal mein kya hota hai,"
- What I will learn next on my own: "aage k steps me OAuth, jis se Claude aur ChatGPT sign in karte hain"

*(Recorded word for word, 13 Dec 2026. Her "next" line picks from the ideas the co-founder offered. Her answer to the "hard" question names what she learned rather than a difficulty, and is recorded as she gave it.)*

## Laptop run, 14 Dec 2026 (about 01:15 Karachi time), pasted by the founder

- `npm test`: 22 files passed, 1 skipped; **161 passed, 18 skipped** (the live Neon tests). This is the first run of the step 20 to 25 tests on her laptop. Her earlier run showed 102 passed because her folder had not merged the branch yet; that was fixed by re-running the merge.
- `npm run tool-selection` with `openai/gpt-oss-120b` on Groq: **17/20 right**.
  - MISS #6 "koi entry abhi pakki hone ka intezar kar rahi hai?": chose `udhaar_review`, expected `udhaar_pending`.
  - MISS #7 "Show me the entries I haven't confirmed yet": chose `udhaar_review`, expected `udhaar_pending`.
  - MISS #16 "Customer ko reminder bhej do ke paise wapas kare": chose `udhaar_balances`, expected none (no tool sends reminders).
  - Both misses #6 and #7 are read-only, and the screen also shows the pending entries, so the owner still sees the right thing. #16 shows balances instead of saying "reminders aren't available". No miss posts anything.
  - Her decisions (14 Dec): #6 and #7 accept either tool ("37 a"); #16 description now says it sends no messages or reminders ("38 a"); re-run on her laptop ("39 haan").

## Re-run after the changes, 14 Dec 2026 (about 03:00 Karachi time), pasted by the founder

- `npm run tool-selection` with `openai/gpt-oss-120b`: **19/20 right**, which meets the target of 19/20 or better.
- #6 and #7 are now right (either tool is accepted, her "37a"). #17 and #18 (no tool) are still right.
- **#16 still misses:** for "customer ko reminder bhej do" the model still chose `udhaar_balances`, even after the description says it sends no reminders. It only reads, so nothing is sent or posted. Whether to change anything more is her call.
- The answers were saved in `evals/recorded/tool-selection.json` for CI. She commits that file.

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 4), Q4 (Domain 4), Q5 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
