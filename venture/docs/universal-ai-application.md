# The five tests

**State on 2026-12-26: two passed on our computer, one half, two not.** "Passed" means by automatic tests with made-up shops. No test has run on a live server.

| Test | Today | Evidence | What is missing |
| --- | --- | --- | --- |
| **1. Works where customers work:** the core job from Claude and from ChatGPT | **not passed** | The connector answers in tests: `product/test/mcp/`, `product/test/long-work/` | It was tried in neither app. [The manual pass](../product/docs/client-matrix.md) is ready |
| **2. Works on its own,** with no AI app open | **passed in tests** | Start, question, signed link and posting: `product/test/closing.test.ts`. The founder ran the demo on their own computer | One close with a real model |
| **3. One core** behind both faces | **passed in tests** | Both use `product/src/tools/`. A mended rule reaches both. `product/test/plugin/`, `product/test/platform/` | |
| **4. You own it** | **half** | The code, the rules and the data model are ours: [architecture](../product/docs/architecture.md). Models go through one route | No accounts in our name hold anything yet. No second model was scored |
| **5. Safe for every company, in every channel** | **passed in tests** for page, API, connector and WhatsApp | `product/test/cross-tenant/`, on every push | An outside person's review: [security review](security-review.md) |

## The plan to pass the rest

| Test | The step | Who |
| --- | --- | --- |
| 1 | Staging, then fifteen minutes in each app | founder: an account at Cloudflare and Neon, and a plan at each app |
| 2 | One made-up month with a key | founder: credit |
| 4 | Accounts in the company's name, and the model trial for two models | founder |
| 5 | A person who knows security reads the code | founder |

**ChatGPT needs one more decision:** its rules don't allow an app to collect one-time codes. [Signing by code](listing/chatgpt/README.md) must be off there.
