# Step 23: Long work in the chat (notes)

**Done when:** "maine mahine ka hisaab lambe kaam ki tarah chalaya: owner chat mein shuru kare, status pooche, aur band karne ki manzoori form ya link se de, AI khud nahi."
*(founder, 13 Dec 2026; the co-founder's suggested line, which she accepted: "22 theek, 23 theek, 24 theek")*

> Built 13 December 2026 by the co-founder, on made-up companies only. Not deployed.

## What is built

- **Long-work tools** in the MCP server (`venture/product/src/mcp/server.ts`):
  - `start_close` returns a job handle at once; it is the step 19 Workflow's instance id;
  - `get_job_status` reports the job's status, for this shop's jobs only;
  - `approve_close` asks the owner to confirm.
- In the Worker these use the real Workflow (`workflowJobs` in `src/worker/index.ts`); in tests, a fake (`src/process/jobs.ts`).
- **How the confirmation works:**
  - `approve_close` asks the person through the app's form (MCP elicitation), and its state is **sealed with HMAC** (`src/mcp/seal.ts`). The seal is bound to the company, person, tool, exact arguments and a 10-minute expiry.
  - The person's role is re-read from the database at the moment of confirming, so an owner demoted mid-run is refused with a clear reason.
- **The fallback is not the step's two-call fallback.** For an app that can't show a form, the tool returns the step 20 **signed approval link**. A second tool call could be made by the model itself, while the link needs the owner signed in and pressing a button. This is a co-founder choice, so it is on the founder's question list.
- **Events** (`createMemoryJobEvents`) carry only company, job id, status and time, and go only to that company's subscribers.
  - **Not yet on a Cloudflare Queue:** creating the Queue is part of the next deploy (her yes).
  - **MCP Tasks** (`tasks/get`) are not used yet. The SDK has them, but which apps support them needs checking against the current client support matrix before relying on them. `get_job_status` works everywhere meanwhile.
- **Tests:** `test/long-work/long-work.test.ts` has 9 tests:
  - the job handle comes back at once and is the same for a repeated month;
  - status is reported for the right company only;
  - events reach the same company only, with no contents;
  - confirm, no and decline;
  - an app without forms gets the signed link;
  - a demoted owner is refused;
  - another company's job is refused;
  - the seal refuses another person, company, tool, changed arguments, expiry and a forged seal.
- All tests: 154 pass, with 18 live Neon tests skipped here.

## Pending (needs the founder)

- Her own `docs/long-work.md`, and her decision on the fallback.
- The talk-through (the customer who goes to lunch).
- Staging deploy (her yes), with the Queue and the `MCP_SEAL_KEY` secret, then `claude.png` and `chatgpt.png`.

## Decisions

- **13 Dec 2026:** the signed link is the fallback for apps without forms, on her "link wala theek hai" (the co-founder's suggestion, which she accepted).

## Reflection

*(founder, 13 Dec 2026, word for word; her lines follow the ideas the co-founder offered)*

- What I learned: "ye seekha k AI khud hisaab band karne ki manzoori kyun nahi de sakta,"
- What was hard and how I got past it: "masla ye aya k Status aur job ka kya matlab hai or Form na dikhe to link kaam aata hai."
- What I will learn next on my own: "Aage ye seekhna hai k  Queues, ya hisaab band karne ke WhatsApp messages"

## Practice questions

**Score: 8 of 10.** Wrong: Q1 (Domain 4), Q2 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
