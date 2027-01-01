# Step 29: The Worker Platform — Notes

**Done when:** each worker is a versioned entry held to its contract in code, each job says which worker and model did it and what it cost, and a shop's own software can get in with a key that can never approve anything.

**Status on 2026-12-25:** built and tested on this computer. The open-weight trial isn't run, and no call has gone through a real AI Gateway: both need accounts.

## What was done

- **Two workers in a registry:** `bookkeeper`, which talks, and `closer`, which is code alone. A shop stays on its version, and an owner can pause either.
- **Contracts** are checked at the door, before the role, on every tool call, every read and every posting. The close checks again before it starts and before it posts.
- **Models** are listed with prices, limits and the data they may see. When one is down, only a model that may see the same data takes over.
- **A budget in dollars** (debt D15), and the step 16 lab is out of the product (debt D18), in `lab/`.
- **A public API and webhooks:** `venture/product/docs/platform.md`.
- **The policy** is a draft: `venture/product/docs/platform-policy.md`.

**What surprised us:** a model that fails can still send an empty beginning. The first version of the fallback took that for an answer, and stopped there. A test caught it.

## The routing report

> **These shops are made up. Nothing here is evidence.**

Four weeks from 2026-10-05, on the fifty made-up jobs of `scripts/made-up-jobs.ts`:

| Activity | Model | Calls | Cost | Fell back | Jobs | Accepted, of those decided | Cost for each accepted job |
| --- | --- | --- | --- | --- | --- | --- | --- |
| converse | anthropic/claude-sonnet-5-5 | 30 | $0.2100 | 0 | 13 | 2 of 2 | $0.1050 |

**The routing change: refused.** Haiku costs a twentieth of Sonnet for each token, so moving `converse` to it is tempting. But nobody has seen it choose tools on our requests, two decided jobs prove nothing, and a wrong tool costs an accountant minutes that are dearer than the whole month's tokens. We look again when the tool eval has been run with both, and thirty real jobs were decided. **The founder may overrule this.**

## Known gaps

- **AI Gateway** was checked by its address and headers only.
- **The model trial:** `venture/docs/model-trial.md` has the plan, the bar and no result. It also shows that the model chosen isn't cheaper than Haiku.
- **One activity uses a model today.** The table of activities is built for more, and hasn't needed to be.
- **The lessons weren't read:** the site can't be opened from the AI's computer.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Contracts and registry | 8 | A test for each contract, over every action we have. Three deliberate breaks were noticed |
| Models and fallback | 7 | Tested with made-up models. No real one was down |
| API and webhooks | 7 | 14 tests, one against a signature worked out elsewhere. No customer has used it |
| Model trial | 3 | Ready, and not run |

## Open, and only the founder can do it

- [x] Which model may see which data: the founder's rule is in the policy, 2026-12-31
- [x] What may be done from ChatGPT and WhatsApp: send as well as look, 2026-12-31
- [ ] Read the terms of Anthropic, OpenAI and Meta: training, and how long data is kept
- [x] Who may open a shop in the pilot: only people we invited, 2026-12-31
- [x] Choose the open-weight candidate: GLM-4.7-Flash, 2026-12-31
- [x] Set the bar: 2026-12-31, before any run
- [ ] Run the trial (needs API credit and a Cloudflare token), and decide
- [x] Accept or overrule the refused routing change: accepted, 2026-12-31
- [x] Set the two budgets: $5 for a shop and $25 for all, 2026-12-31. Rupees at the rate in `venture/docs/first-price.md`
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What I would do differently: write down the limit, the pass mark and "what would change this decision" first, and look at the result after. And for Pakistan, keep the limit in dollars and show it in rupees, so that it isn't wrong when the rate changes

## Reflection

*The founder's words, sent in Roman Urdu on 2026-12-31 and translated by the AI.*

- What I learned: the promise "only Claude" holds for our own worker only. If an owner asks from ChatGPT or WhatsApp, that company sees the data too, so saying it plainly is the real trust. And limits on cost and price must be settled before seeing the result, or else you want to move them afterwards.
- What was hard and how I got past it: "only look" or "also send". Sending risks a wrong entry, but the daily message comes through WhatsApp. I decided to allow sending, with everything starting as `reported`, signing on our page, and the AI's limits at $5 and $25.
- What I will learn next on my own: to run GLM-4.7-Flash for real on the 20 made-up lines once there is API credit, and see whether it passes the bar. And to read the terms of Anthropic, OpenAI and Meta myself: for how many days do they keep data?
