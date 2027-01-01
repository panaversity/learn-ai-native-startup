# Foundation memo

**First written on 2026-12-22 by the AI co-founder, priced again on 2026-12-28** with the job mix and review cost of [the first price](first-price.md). The crash results are measured. The costs are estimates: no paid model has run, and the rates come from web search summaries or a price list, not from the providers' pages.

## What a crash did

One worker, one spec, the same tests on both. Each object was killed for real, in the Workers runtime on this computer, with a scripted model.

| Killed while | Pi Durable | OpenAI Agents SDK, nothing added |
| --- | --- | --- |
| The tool was running | Finished by itself, in under a second | Work lost. Nothing resumed in 6 seconds, and nothing was saved |
| The model was answering | Finished by itself after about 4 seconds | Work lost |

Nobody asked again in either case. Claude Managed Agents wasn't tested. The SDK result isn't a fault: durability is the part it leaves to us.

Both workers passed the other seven tests, including a refused tool input that names another shop.

## Cost of one closed month

Job mix from `venture/toolkit/cost-model/`: 229 model calls. In Pakistani rupees, at 276.15 to the dollar. All *estimated*.

| | Pi Durable | OpenAI Agents SDK | Claude Managed Agents |
| --- | --- | --- | --- |
| Model tokens, same Claude models on each | 189 | 189 | 189 |
| Runtime | Part of our Cloudflare bill, below 14 (guess) | The same, plus our time to build durability | 0.38 hours × [$0.08](https://claude.com/blog/claude-managed-agents) = 8 |
| Accountant's review, 45 minutes | 1,875 | 1,875 | 1,875 |

The 0.38 hours assumes 6 seconds a call. The SDK would need an adapter to run Claude; on OpenAI's own models the token cost would differ.

**So cost doesn't decide this.** The three are within a few rupees of each other, on a job that sells for PKR 6,000 and where the review costs 1,875. (The first price allows 552 for all runtime, a careful guess for the whole product, not only the agent.) The usual argument for the open stack, that it is cheaper, doesn't hold with our numbers.

## What does decide it

| | Open stack (Pi Durable) | Claude Managed Agents |
| --- | --- | --- |
| Who runs it | We do, including upgrades that can't be undone | Anthropic |
| Where a shop's conversation is stored | Our Cloudflare account | Anthropic's service, until deleted |
| Choice of model | Any | Claude only |
| Maturity | Experimental; the API changes between releases | In beta |
| Fit with the next steps | The academy's reference stack, with prompts and tests for it | Allowed, but we adapt every step |

## The economy model

**Not scored.** The five questions and both models are set up in `venture/product/eval/`. They need an Anthropic key with credit.

| Model | Score out of 5 | Cost per question |
| --- | --- | --- |
| claude-sonnet-5-5 | | |
| claude-haiku-5-5 (economy) | | |

## The choice

**The open stack, the academy's default. The founder chose it on 2026-12-22**, after seeing the crash results and that cost doesn't separate the options. The reasons are that shop records stay in our own account, one Worker can serve both our own channels and the connector inside Claude and ChatGPT, and it survived both kills.

**The best case against:** we are one person at ten hours a week, on an experimental harness. For about eight rupees a month per shop, Managed Agents would take that work away.

## What would change it

- The service months (the Idea gate chose a service first) show that the AI saves no hours: then neither foundation is worth running
- A Pi or `agents` upgrade costs us more than a day, twice in three months
- Customers or their accountants accept conversations being held by Anthropic
- The economy model scores no worse on Claude, and we never use another provider: then the choice of models is worth nothing to us
