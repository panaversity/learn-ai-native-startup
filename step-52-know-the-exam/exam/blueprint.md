# PCSF-F blueprint: my evidence for each objective (Part I, Domains 1 to 8)

> Table drafted by the co-founder on 18 Dec 2026 from `docs/pcsf-f-skills-map.md` (step 52, instruction 3). Each evidence path was checked to exist; **open each one yourself** before you rate. *My rating* is the founder's own (18 Dec 2026): 11 confident, 22 shaky, 1 not practised.

| Objective | Domain (questions) | Steps | Evidence in my fork | Note | My rating |
| --- | --- | --- | --- | --- | --- |
| **1.1** Working with an AI Teammate Under Human Control | 1. Toolkit (7) | 1, 3, 4 | `venture/CLAUDE.md` |  | confident |
| **1.2** Directing Code You Did Not Write | 1. Toolkit (7) | 3, 16 to 24 | `venture/product/test/dsor/answer-race.test.ts` |  | shaky |
| **1.3** Measuring and Costing an AI Worker | 1. Toolkit (7) | 2, 6, 13 | `venture/toolkit/tiny-worker/golden/cases.jsonl` |  | confident |
| **2.1** Vertical, Beachhead and Business Model | 2. Idea Validation (12) | 7 | `venture/docs/vertical-decision.md` |  | confident |
| **2.2** The Founding Pair and the Expert's Judgment | 2. Idea Validation (12) | 8 | `venture/docs/founders.md` |  | shaky |
| **2.3** Problem Hypotheses and Markets | 2. Idea Validation (12) | 9, 10 | `venture/docs/problem.md` |  | confident |
| **2.4** Customer Discovery and Prototypes | 2. Idea Validation (12) | 11, 12, 14 | `venture/evidence/prototype-sessions.md` |  | shaky |
| **2.5** Gate Decisions from Evidence | 2. Idea Validation (12) | 15 | `venture/docs/idea-gate.md` |  | confident |
| **3.1** Market Entry with the PPP Strategy | 3. Market Entry (7) | 7, 41, 45 | `venture/docs/growth-and-platform-risk.md` | piggyback-or-native route: check it names the route | shaky |
| **3.2** The Moat | 3. Market Entry (7) | 45 | `venture/docs/moat.md` |  | shaky |
| **4.1** The Universal AI Application | 4. Building Universal AI Applications (52) | 17, 21, 40, 51 | `venture/docs/universal-ai-application.md` |  | shaky |
| **4.2** How AI Workers, Skills and MCP Work | 4. Building Universal AI Applications (52) | 2, 4, 21 | `venture/product/src/mcp/server.ts` |  | confident |
| **4.3** Foundation, Architecture and Scope on the Reference Stack | 4. Building Universal AI Applications (52) | 5, 16, 17, 28, 31 | `venture/product/docs/architecture.md` |  | shaky |
| **4.4** Durable Workers on Pi Durable and Durable Objects | 4. Building Universal AI Applications (52) | 16, 18 | `venture/product/src/pi/udhaar-worker.ts` |  | shaky |
| **4.5** Business Processes on Workflows, Queues and Cron Triggers | 4. Building Universal AI Applications (52) | 19, 42 | `venture/product/src/process/udhaar-close.ts` |  | shaky |
| **4.6** The Three Governed Records | 4. Building Universal AI Applications (52) | 8, 17 to 19, 32, 45 | `venture/product/src/dsor/door.ts` |  | confident |
| **4.7** Multi-Tenant Data on Neon and Better Auth | 4. Building Universal AI Applications (52) | 5, 20, 30 | `venture/product/migrations/002_app_role.sql` |  | confident |
| **4.8** The Product as an MCP Connector | 4. Building Universal AI Applications (52) | 21 | `venture/product/docs/mcp-tools.md` |  | confident |
| **4.9** MCP Apps and Generative UI | 4. Building Universal AI Applications (52) | 22, 38 | `venture/product/docs/generative-ui.md` |  | shaky |
| **4.10** Long Work and Confirmations in the Chat | 4. Building Universal AI Applications (52) | 23 | `venture/product/docs/long-work.md` |  | shaky |
| **4.11** Search with pgvector, Skills over MCP and Distribution | 4. Building Universal AI Applications (52) | 32, 39, 40 | `venture/product/src/search/search.ts` |  | shaky |
| **4.12** Running Workers as a Platform with AI Gateway | 4. Building Universal AI Applications (52) | 29, 31 | `venture/product/src/ops/internal-workers.ts` | the code calls Groq directly: no Cloudflare AI Gateway found in `src/` (a gap for this objective) | shaky |
| **4.13** Improving the Worker Safely | 4. Building Universal AI Applications (52) | 43, 44 | `venture/product/src/learning/learning.ts` | not qualified on real data yet (step 43) | shaky |
| **4.14** Production Readiness and Release Gates | 4. Building Universal AI Applications (52) | 28, 34, 35 | `venture/product/docs/load-report.md` |  | shaky |
| **5.1** Security Review and Threats | 5. Trust (8) | 24 | `venture/docs/security-review.md` |  | shaky |
| **5.2** Compliance and Enterprise Readiness | 5. Trust (8) | 31, 33, 47 | `venture/docs/security/security-page.md` |  | shaky |
| **5.3** Real People, Privacy and Honest Evidence | 5. Trust (8) | 11, 12, 26, 31, 50 | `venture/product/docs/personal-data-flows.md` |  | shaky |
| **6.1** Measures Before Launch | 6. Product-Market Fit (6) | 25 | `venture/docs/metrics.md` |  | confident |
| **6.2** Pilots and the Product-Market Fit Verdict | 6. Product-Market Fit (6) | 26, 27 | `venture/docs/pmf-verdict.md` |  | confident |
| **7.1** Pricing per Result and Getting Paid | 7. Unit Economics (9) | 13, 37 | `venture/evidence/payments/payments.md` |  | shaky |
| **7.2** Unit Economics | 7. Unit Economics (9) | 36 | `venture/docs/unit-economics.md` |  | shaky |
| **7.3** Channels and Go-to-Market | 7. Unit Economics (9) | 41, 48 | `venture/docs/funnel.md` |  | shaky |
| **7.4** The Financial Model and the Company Story | 7. Unit Economics (9) | 49, 50, 51 | `venture/docs/finance/plan.md` | model inputs mostly assumed | not practised |
| **8.1** The Founder Bottleneck and Operations on Workers | 8. Scaling (4) | 42, 46 | `venture/docs/operations/founder-audit.md` | 2 days, not two weeks | shaky |
