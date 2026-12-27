# Step 34: Every Client, Every Release: Connector Evals and Cross-Client Tests

**Done when (drafted with my AI; confirm it is yours):** my connector eval set (at least forty realistic requests, including no-tool, ambiguous and approval-without-confirmation cases) runs through the Claude API's MCP connector against staging as a made-up company, scores at or above my target, and blocks a production deploy below it; a weekly run against production with a test company catches model changes; my client matrix records what Claude on the web, Claude Desktop and ChatGPT support today, with a fallback and a manual test for each; and the manual pass is done in every app with screenshots.

## What was done (with my AI, 21 Dec 2026)

- `evals/connector.jsonl`: 46 requests - 22 that need no tool (including 3 about another company or an injection, 6 ambiguous, and capability/off-topic ones), 5 approval rows (3 approval-without-confirmation), 2 screen rows, and tool rows for 10 tools. Each row has the expected tool or none, the arguments worth asserting, whether a screen appears, whether a confirmation is asked, and why.
- `evals/connector.md`: says plainly that the set is a draft the founder owns, what each field means, the rules the test enforces, and what the eval can and cannot see through the API connector.
- `evals/connector/promptfooconfig.yaml` + `evals/connector/tests.cjs`: Promptfoo with the Anthropic provider over the MCP connector against staging, as the made-up company Ayesha Fabrics, the token from the environment. One test per row: `trajectory:tool-used` and `trajectory:tool-args-match` for the tool and arguments, JavaScript assertions for no-tool, screen and confirmation. No model judge. The dated report is written by the CLI command.
- `docs/client-matrix.md`: Claude on the web, Claude Desktop, ChatGPT and others, for screens, Tasks, Events, elicitation and skills. Every untested cell is UNCONFIRMED with the date the public docs were read (21 Dec 2026), the fallbacks are named, and the manual pass is written but not done.
- `.github/workflows/connector-eval.yml`: `ksor build` on `venture/ksor`, typecheck and Vitest, the staging eval gated at the target score, a weekly production eval with the test company, and a deploy-gate job. `ci.yml` is untouched.
- `src/evals/connector-set.ts` + `test/evals/connector-set.test.ts`: Zod validation of the rows against `TOOLS` from `src/tools/registry.ts` (read-only): counts, unique requests, known and model-visible tools, a screen only for a tool that has one, a confirmation only for a destructive tool, arguments that belong to the tool.

## Test results (21 Dec 2026)

- From `venture/product`: `npx vitest run test/evals/connector-set.test.ts` - **14 tests passed** (1 file).
- `npm run typecheck` - clean.
- Not run here: `ksor build`, the Promptfoo eval, and the GitHub workflow.

## What is not proven yet

- **The eval has never run.** There is no Claude API key or staging token in this session, so no row has been scored and there is no latest score. The target of 90 percent in `NOTES.md` and the workflow is a proposal, not a measurement.
- **The manual pass is not done.** No app was opened; `claude.png`, `claude-desktop.png` and `chatgpt.png` do not exist. The client matrix is from public docs, not from the apps.
- **The expected outcomes are a draft.** I wrote them; the founder has not checked them against the product's promises. The founder owns them.
- **The client matrix cells are community-matrix entries read on 21 Dec 2026**, and a blank there means "not listed", not "unsupported".
- **The workflow has never run on GitHub.** The gate's report parsing assumes Promptfoo's JSON shape (`results.results[].success`); the first real run must confirm it.
- **The Promptfoo config has never been loaded.** `tests.cjs` is CommonJS because the package is ESM; the installed Promptfoo version must confirm it loads a `.cjs` generator.
- **The screen is not checked as a screen.** The API connector runs tool calls only, so the eval checks the screen-bearing tool was called; the rendering is a manual check.

## NEEDS HUMAN (exactly what I must do)

1. Read the 46 rows, rewrite them in my customers' words, and own every expected outcome; set the real target score and record it in the decision log.
2. Set the GitHub secrets (`ANTHROPIC_API_KEY`, `MCP_STAGING_URL`, `MCP_PRODUCTION_URL`, `MCP_TEST_COMPANY_TOKEN`) and run the eval; put the dated score here.
3. Do the manual pass in Claude on the web, Claude Desktop and ChatGPT, fix or record every difference, and save the three screenshots.
4. Show the gate blocking once with a deliberately broken tool description.
5. Answer the eleven practice questions on my own and write three reflection lines.
6. Commit, tag `step-34-done`, push.

## Practice questions

Practice: 10 of 11 (1 B, 2 A D, 3 C, 4 D, 5 C, 6 B, 7 B, 8 D, 9 B, 10 A, 11 B)
Missed: 6 (Domain 4, 4.14, re-read Key concepts)

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 10 of 11). Question 6's mistake: a scripted HTTP client skips the model's tool choice,
which is what the connector eval measures.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would get the Claude API key and staging token before writing the workflow, so the eval is actually run and the target is a measurement rather than a proposal. I would rewrite the 46 rows in my customers' words and own every expected outcome before scoring them. I would then do the manual pass in Claude on the web, Claude Desktop and ChatGPT, save the three screenshots, and show the gate blocking once with a deliberately broken tool description.

## Reflection

1. I learned that connector reliability depends on automated evals, cross-client testing, client matrices, and CI release gates to catch regressions before deployment.
2. The hardest part was understanding how the eval set tests a deployed connector. I got past it by reviewing the difference between calling the connector through its `/mcp` endpoint and testing tool functions directly.
3. Next, I will learn more about MCP protocol testing, automated connector evaluations, model updates, and building reliable cross-client release pipelines.
