# The platform

What runs the workers, on which model, at what cost, and how other software gets in. The rules behind it: `platform-policy.md`.

| Part | Where | What it holds to |
| --- | --- | --- |
| Workers | `src/platform/workers.ts`, table `workers` | A worker is a versioned entry in code. A shop stays on its version while that one lives. States: active, suspended, retired |
| Router of work | `assign` | Code decides who gets a message or a close. The worker and its version are on `assignments`, `jobs`, `usage` and `audit` |
| Contract | `Caller.within`, checked in `Door.unauthorized` | A worker's list, and the person's role. Both must allow it. A refusal is written down with `NOT_IN_CONTRACT` |
| Models | `src/platform/models.ts` | Price, limits, and the data it may see. What isn't listed can't be called |
| Fallback | `routed` | Only when a model is down and has said nothing yet. Only to one that may see the same data. The reason is on the usage row |
| Context | `src/platform/context.ts` | Role, shop, last months, open questions, in at most 300 tokens. What was told is written down by name |
| Budget | `src/coordinator.ts` | Messages, and dollars at list price. What is over waits for next month |
| Routing report | `npm run routing` | Cost for each accepted job, by activity and model |

## A new version of a worker

1. Add an entry with the next version to `WORKERS`. Leave the old one `live`.
2. New shops get the new one. To move one shop, set its row in `workers`.
3. When it has proved itself, mark the old entry `retired`. Every shop moves with its next assignment. A close that is under way keeps the version it began with, so keep the entry.

## AI Gateway

On a public address every model call goes through it, and the Worker refuses to call otherwise. On your own computer it isn't needed.

1. In Cloudflare: AI, then AI Gateway, then create one for staging. Turn its caching off: two shops must never share an answer.
2. Store the Anthropic key in the gateway (Provider Keys). The Worker never has it.
3. Set a rate limit and a spending limit there: a second wall, if ours fails.
4. Make an API token that may only run AI Gateway. `npm run setup` asks for it.
5. Put the account ID and the gateway's name in `cloudflare.config.ts`. Neither is a secret.

**Not tried yet:** there is no Cloudflare account. The tests check the address and the headers, not a real answer.

## The public API

- An owner makes a key on `/keys`. It is shown once, and we keep its hash.
- It works for that owner, in that shop, within its scopes, and ends with their membership.
- `POST /api/v1/tools/{tool}` with `Authorization: Bearer cbk_…`. The tools are the ones an AI app gets, without those that record, answer or approve. The description: `/api/v1/openapi.json`.
- 240 calls a minute for each key.

| Scope | Tools |
| --- | --- |
| `books:read` | `get_close_status`, `ask_books`, `list_transactions`, `list_exceptions`, `find_double_payments`, `list_open_questions`, `get_job_status` |
| `close:start` | `start_close` |

## Webhooks

**For an accountant who looks after many shops:** `close.ready_to_approve` tells their own software that a month waits for a signature. Each shop's owner adds the address.

- Three events: `close.waiting_for_you`, `close.ready_to_approve`, `close.ended`. The month, the job and its status, and no record.
- Signed as [Standard Webhooks](https://www.standardwebhooks.com/) describes, so its libraries can check them. Each address has its own secret.
- **For the receiver:** check the signature, refuse a timestamp older than five minutes, and ignore an ID you have seen. We may send one twice.
- We send only to public https names, follow no redirect, wait ten seconds, and read nothing back. After twelve tries over about two days we stop, and tell the owners.
- **A gap we know:** a public name can point to a private address. Workers send from Cloudflare's network, which can't reach a customer's or our private network, so we rely on that.
