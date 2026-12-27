# Foundation comparison (step 16): one small worker, one spec

Drafted with my AI (19 Dec 2026). The founder's spec; the kill tests need real infrastructure.

## The small worker's spec

One worker for the venture with **one read-only tool**: answer "what did this shop spend on supplies
last month?" from made-up records. The tool takes a month and a category, never a company; the company
comes from the caller.

## Three failure tests

| Test | What it proves | Status here |
| --- | --- | --- |
| It answers from the tool, not from thin air | The answer's entries match the posted records exactly | Covered in code: `mcp.test.ts` (ask_books), exact totals |
| It refuses a question outside its job | A future period or an unknown tool gets a clear refusal or abstention | Covered: `ask_books` abstains on a future period; unknown tools refused |
| It survives being killed mid-run | A crash resumes without repeating a side effect | Covered in the core (`worker.test.ts` crash; `dsor.test.ts` one key). **Not yet on real Pi Durable / the SDK**: NEEDS HUMAN |

## The two foundations

| | Pi Durable (open stack) | OpenAI Agents SDK | Claude Managed Agents |
| --- | --- | --- | --- |
| Durable by itself | Yes: every turn saved in a Durable Object | No: you add durability | Yes, hosted |
| Model choice | Any model | OpenAI-first | Claude only |
| Cost per job, this venture | Model + runtime from the cost model: **$0.2075 estimated** (review $5.00 is the same on any) | Same model cost; plus the durability you build | Tokens + session hours: **[read the pricing page]** |
| Crash behaviour | To be measured (NEEDS HUMAN) | To be measured | To be measured |

Nothing in the "crash behaviour" row is measured yet. Nothing here is claimed as measured.
