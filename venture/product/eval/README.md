# Two models, five questions

**Not run yet:** it needs an Anthropic key with credit. It should cost a few cents.

1. Copy `.dev.vars.example` to `.dev.vars` and add the key.
2. In one terminal: `npx wrangler dev --port 8787`
3. In a second: `npx wrangler dev --port 8788 --var PI_MODEL:claude-haiku-5-5 --persist-to .wrangler/economy`
4. In a third: `npm run eval`

Copy the score of each model into `venture/docs/foundation-memo.md`. The worker doesn't report tokens yet, so take the cost from the Anthropic console, before and after.
