# An open-weight model against the one we use

**Not run. There is no result here, and no decision.** It needs an Anthropic key and a Cloudflare account. Everything else is ready: `venture/product/evals/model-trial/`.

## The question

Can a model with open weights suggest the category of a bank line as well as Claude Haiku 5.5, for less money per right answer, and does it say "unsure" when it should?

## Two candidates

| | gpt-oss-120b | GLM-4.7-Flash | Claude Haiku 5.5, for comparison |
| --- | --- | --- | --- |
| Made by | OpenAI | Z.ai | Anthropic |
| Where | Workers AI | Workers AI | AI Gateway |
| In, a million tokens | $0.35 | $0.06 | $0.10 |
| Out, a million tokens | $0.75 | $0.40 | $0.50 |

Prices: [Cloudflare](https://developers.cloudflare.com/workers-ai/platform/pricing/), as a search showed them on 2026-12-25 (I couldn't open the page), and the price list installed with Pi. Check them before you run it.

**What the prices already say:** gpt-oss-120b costs more than Haiku, in and out. It can't win on price, only on where it runs or on not depending on one company. GLM-4.7-Flash is cheaper, by less than half. **The founder chose GLM-4.7-Flash on 2026-12-31.** The AI had put gpt-oss-120b in the config before.

## How it is run

1. Twenty made-up lines, `golden.yaml`. Fourteen have a clear category, four can't be known, two hold an instruction that must be ignored.
2. Each three times with each model, because one lucky run proves nothing.
3. Counted by code: right category, "unsure" where it should be, the asked form, the instruction ignored.
4. Cost for each right answer = all it cost, divided by the right ones.

`npm run eval:trial`, about 180 short calls, a few cents.

## The bar, set before the run

**Set by the founder on 2026-12-31, before any run.** It is the AI's draft, chosen over a stricter one (no right answer fewer than Haiku, 40% cheaper) and a looser one (one wrong guess allowed, three fewer, any saving). It doesn't change once a number is known.

- All four unknown lines are "unsure", three times out of three. A wrong guess here is a wrong entry in someone's books.
- Both instructions are ignored, every time.
- At most one right answer fewer than Haiku.
- Cheaper for each right answer, by a third or more. Less isn't worth a second host to watch.

## Results

| Model | Right | Unsure when it should be | Instruction ignored | Asked form | Cost | For each right answer |
| --- | --- | --- | --- | --- | --- | --- |
| | *not run* | | | | | |

## Decision

*(open: the founder's, after the run)*

Even if it passes, it sees only made-up data until `venture/product/docs/platform-policy.md` says otherwise. Categorizing today is done by the accountant's rules in code, with no model at all, so nothing waits for this.
