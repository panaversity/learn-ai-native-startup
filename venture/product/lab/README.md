# The step 16 lab: two foundations, two models, five questions

It left the product in step 29, so it no longer ships with it. Its tests: `npm run test:lab`.

**Not run yet:** it needs an Anthropic key with credit. It should cost a few cents.

1. Put the key in `lab/.dev.vars`, which Git ignores: `ANTHROPIC_API_KEY=`.
2. In one terminal: `npx wrangler dev -c lab/wrangler.jsonc --port 8787`
3. In a second: `npx wrangler dev -c lab/wrangler.jsonc --port 8788 --var PI_MODEL:claude-haiku-5-5 --persist-to .wrangler/economy`
4. In a third: `npm run eval`

Copy the score of each model into `venture/docs/foundation-memo.md`. The worker doesn't report tokens yet, so take the cost from the Anthropic console, before and after.
