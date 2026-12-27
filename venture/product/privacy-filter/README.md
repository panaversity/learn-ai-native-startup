# Privacy Filter service

Step 31's detector: text in, labelled spans out. It runs OpenAI Privacy Filter
(Apache 2.0, a preview) with Transformers.js on the CPU, in a Cloudflare Container
beside the Worker in production. It is a measured layer, **never** anonymization.

## What it is

- `POST /detect` with `{ "text": "...", "operatingPoint": "precise|balanced|broad" }`
  returns `{ "spans": [{ "label", "start", "end", "score" }], "model": "..." }`.
- `GET /health` returns `{ "status": "ok", "model": "..." }`.
- The eight labels are OpenAI Privacy Filter's own: `private_person`,
  `private_address`, `private_email`, `private_phone`, `private_url`,
  `private_date`, `account_number`, `secret`.
- Both the request and the answer are validated with Zod. Spans must be in order
  and inside the text. An unknown model label stops the service at startup: it
  would otherwise be silently dropped, which is a leak.

## Run it locally (the free-plan route)

```bash
npm install
npm test                  # the shape rules, no model
MODEL=1 npm test          # the real model, one made-up sentence (downloads the weights)
node src/server.ts        # needs the weights, so usually in the container
```

The product's `src/privacy/` calls this over HTTP (`src/privacy/adapters/container.ts`),
so the same code works against a local service or the Container.

## The Container

`Dockerfile` installs the service and bakes the weights into the image at build
time (a cold start never downloads them). Start from `standard-1` (4 GiB): `lite`
(256 MiB) and `basic` (1 GiB) cannot hold the model and its runtime.

**This account is on the Workers free plan, so Containers are refused** ("Deploying
containers requires the Workers Paid plan"). Evaluation and tests run the service
locally; production needs the paid plan. That is recorded in the step's NOTES.

## Cost

Cost per 1,000 messages = instance price per second × (cold start + time per
1,000 characters × length) from the Containers pricing page. **Not measured yet**
(no Container on the free plan); `docs/privacy-filter-eval.md` records it as pending.
