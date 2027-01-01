# The blueprint: 34 objectives and my evidence

**The AI looked for the evidence on 2026-12-26. The ratings are mine.** The number behind a domain says how many of the exam's 105 questions it has.

**Read this first.** An AI wrote nearly every file named here. So a file shows that the work exists in this fork. It doesn't show that I could defend it. **Rate what you could explain to a sceptic without the file:**

- *confident*: I could explain every choice
- *shaky*: I know it, and couldn't defend every choice
- *not practised*

| Objective | Domain (questions) | Steps | One file | What it shows, and what it doesn't | My rating |
| --- | --- | --- | --- | --- | --- |
| **1.1** Working with an AI Teammate Under Human Control | 1. The AI-Native Founder's Toolkit (7) | 1, 3, 4 | [`venture/CLAUDE.md`](../../venture/CLAUDE.md) | The rules for the AI. The founder let it commit and push in this fork, against the usual rule | |
| **1.2** Directing Code You Did Not Write | 1. The AI-Native Founder's Toolkit (7) | 3, 16 to 24 | [`venture/product/test/door.test.ts`](../../venture/product/test/door.test.ts) | The AI wrote the tests and the code. Can you say what each test would catch? | |
| **1.3** Measuring and Costing an AI Worker | 1. The AI-Native Founder's Toolkit (7) | 2, 6, 13 | [`venture/toolkit/tiny-worker/src/price.ts`](../../venture/toolkit/tiny-worker/src/price.ts) | The cost of a call. **The golden set was never scored with a real model** | |
| **2.1** Vertical, Beachhead and Business Model | 2. Idea Validation and Customer Discovery (12) | 7 | [`venture/docs/vertical-decision.md`](../../venture/docs/vertical-decision.md) | You chose bookkeeping. The rest is the AI's proposal that you accepted | |
| **2.2** The Founding Pair and the Expert's Judgment | 2. Idea Validation and Customer Discovery (12) | 8 | [`venture/docs/founders.md`](../../venture/docs/founders.md) | A split on paper. No expert, no approved rule | |
| **2.3** Problem Hypotheses and Markets | 2. Idea Validation and Customer Discovery (12) | 9, 10 | [`venture/docs/problem.md`](../../venture/docs/problem.md) | Drafted by the AI. The kill criteria were set before any interview | |
| **2.4** Customer Discovery and Prototypes | 2. Idea Validation and Customer Discovery (12) | 11, 12, 14 | **none found** | An interview guide is there, `venture/docs/discovery/interview-guide.md`. **Nobody was interviewed**, no session was held | |
| **2.5** Gate Decisions from Evidence | 2. Idea Validation and Customer Discovery (12) | 15 | **none found** | A frame, `venture/docs/idea-gate.md`. **No decision was made** | |
| **3.1** Market Entry with the PPP Strategy | 3. Market Entry and Defensibility (7) | 7, 41, 45 | [`venture/docs/vertical-decision.md`](../../venture/docs/vertical-decision.md) | Section 6, native first. The pivot limits in `venture/docs/moat.md` are only proposed | |
| **3.2** The Moat | 3. Market Entry and Defensibility (7) | 45 | [`venture/docs/moat.md`](../../venture/docs/moat.md) | 25 hard cases, all written by an AI | |
| **4.1** The Universal AI Application | 4. Building Universal AI Applications (52) | 17, 21, 40, 51 | [`venture/docs/universal-ai-application.md`](../../venture/docs/universal-ai-application.md) | The five tests. Claude and ChatGPT were never tried | |
| **4.2** How AI Workers, Skills and MCP Work | 4. Building Universal AI Applications (52) | 2, 4, 21 | [`venture/toolkit/tiny-worker/src/loop.ts`](../../venture/toolkit/tiny-worker/src/loop.ts) | The loop with its two caps. The one real run is missing | |
| **4.3** Foundation, Architecture and Scope on the Reference Stack | 4. Building Universal AI Applications (52) | 5, 16, 17, 28, 31 | [`venture/docs/foundation-memo.md`](../../venture/docs/foundation-memo.md) | Crash results are measured, costs estimated. You chose Pi Durable | |
| **4.4** Durable Workers on Pi Durable and Durable Objects | 4. Building Universal AI Applications (52) | 16, 18 | [`venture/product/test/closebook.test.ts`](../../venture/product/test/closebook.test.ts) | Crash, eviction and a message sent twice | |
| **4.5** Business Processes on Workflows, Queues and Cron Triggers | 4. Building Universal AI Applications (52) | 19, 42 | [`venture/product/test/closing.test.ts`](../../venture/product/test/closing.test.ts) | The close, its stable ID, the wait for a person | |
| **4.6** The Three Governed Records | 4. Building Universal AI Applications (52) | 8, 17 to 19, 32, 45 | [`venture/product/docs/architecture.md`](../../venture/product/docs/architecture.md) | Built and tested. The KSoR holds no approved rule | |
| **4.7** Multi-Tenant Data on Neon and Better Auth | 4. Building Universal AI Applications (52) | 5, 20, 30 | [`venture/product/test/cross-tenant/walls.test.ts`](../../venture/product/test/cross-tenant/walls.test.ts) | Forced row-level security, tried from another shop | |
| **4.8** The Product as an MCP Connector | 4. Building Universal AI Applications (52) | 21 | [`venture/product/src/mcp.ts`](../../venture/product/src/mcp.ts) | The connector. Its tools are explained in `venture/product/docs/mcp-tools.md` | |
| **4.9** MCP Apps and Generative UI | 4. Building Universal AI Applications (52) | 22, 38 | [`venture/product/docs/screens.md`](../../venture/product/docs/screens.md) | Three screens. Tried in a browser, in no AI app | |
| **4.10** Long Work and Confirmations in the Chat | 4. Building Universal AI Applications (52) | 23 | [`venture/product/docs/long-work.md`](../../venture/product/docs/long-work.md) | Tasks, events and the sealed confirmation | |
| **4.11** Search with pgvector, Skills over MCP and Distribution | 4. Building Universal AI Applications (52) | 32, 39, 40 | [`venture/product/docs/skills-over-mcp.md`](../../venture/product/docs/skills-over-mcp.md) | Search is in `venture/product/src/search/`. Nothing is listed anywhere | |
| **4.12** Running Workers as a Platform with AI Gateway | 4. Building Universal AI Applications (52) | 29, 31 | [`venture/product/docs/platform.md`](../../venture/product/docs/platform.md) | Role contracts and routes. No model was compared with real calls | |
| **4.13** Improving the Worker Safely | 4. Building Universal AI Applications (52) | 43, 44 | [`venture/product/docs/releases.md`](../../venture/product/docs/releases.md) | Gate, canary and rollback. No real lesson went through them | |
| **4.14** Production Readiness and Release Gates | 4. Building Universal AI Applications (52) | 28, 34, 35 | [`venture/product/docs/load-report.md`](../../venture/product/docs/load-report.md) | On one computer. The restore: `venture/product/docs/restore-drill.md` | |
| **5.1** Security Review and Threats | 5. Trust: Security, Compliance and Honest Evidence (8) | 24 | [`venture/docs/security-review.md`](../../venture/docs/security-review.md) | By an AI. You haven't said yes to the accepted risks | |
| **5.2** Compliance and Enterprise Readiness | 5. Trust: Security, Compliance and Honest Evidence (8) | 31, 33, 47 | [`venture/docs/security/framework-review.md`](../../venture/docs/security/framework-review.md) | Drafts, and no certificate | |
| **5.3** Real People, Privacy and Honest Evidence | 5. Trust: Security, Compliance and Honest Evidence (8) | 11, 12, 26, 31, 50 | [`venture/docs/discovery/consent.md`](../../venture/docs/discovery/consent.md) | The rules are kept. No consent was ever asked, because nobody was met | |
| **6.1** Measures Before Launch | 6. Product-Market Fit (6) | 25 | [`venture/docs/metrics.md`](../../venture/docs/metrics.md) | Set before any user. Your own predictions are missing | |
| **6.2** Pilots and the Product-Market Fit Verdict | 6. Product-Market Fit (6) | 26, 27 | **none found** | Frames: `venture/docs/contract-of-success.md`, `venture/docs/pmf-verdict.md`. **No pilot, no verdict** | |
| **7.1** Pricing per Result and Getting Paid | 7. Unit Economics, Pricing and Growth (9) | 13, 37 | [`venture/product/docs/billing.md`](../../venture/product/docs/billing.md) | Built with a stand-in for Stripe. The price is a placeholder | |
| **7.2** Unit Economics | 7. Unit Economics, Pricing and Growth (9) | 36 | [`venture/docs/unit-economics.md`](../../venture/docs/unit-economics.md) | The sums are tested, the inputs assumed. No CAC, LTV or payback | |
| **7.3** Channels and Go-to-Market | 7. Unit Economics, Pricing and Growth (9) | 41, 48 | [`venture/evidence/channel/experiment-01.md`](../../venture/evidence/channel/experiment-01.md) | Planned. **No experiment was run** | |
| **7.4** The Financial Model and the Company Story | 7. Unit Economics, Pricing and Growth (9) | 49, 50, 51 | [`venture/docs/finance/plan.md`](../../venture/docs/finance/plan.md) | A tested model on assumptions. No decision by you | |
| **8.1** The Founder Bottleneck and Operations on Workers | 8. Scaling a Company That Runs Without Its Founder (4) | 42, 46 | [`venture/docs/operations/bottleneck-map.md`](../../venture/docs/operations/bottleneck-map.md) | Drafted by the AI. **No week away** | |

**None found for three:** 2.4, 2.5 and 6.2. All three need real people.
