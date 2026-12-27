# Spec: cloud-afternoon (step 5)

A small Worker that meets Cloudflare (a Worker and one Durable Object) and Neon
(one table under row-level security), proves the tenant wall with tests, and is
deleted afterwards. This is toolkit practice, not the product.

## Routes

| Route | Behaviour |
| --- | --- |
| `GET /hello` | `200` with `{ "message": "hello from ledger-desk-toolkit" }` |
| `GET /count/<company>` | Increments the Durable Object named `company:<company>` and returns `{ company, count }`. A second call for the same company returns `count + 1`; another company starts at 1. A company that is not `^[a-z0-9][a-z0-9-]{0,62}$` gets `400`. |
| `GET /rows` | Reads `notes (company_id, body)` in one transaction. The company comes from the `x-company-id` header (toolkit only; from step 20 it comes from the signed-in user). An optional `?company_id=` filter is added to the query. |
| anything else | `404` |

## Tenant rules

1. `/rows` always opens one transaction. When a company is given, it runs
   `select set_config('app.company_id', $1, true)` first, so the setting is
   transaction-local and cannot leak into the next request.
2. The query runs under `notes` with row-level security **enabled and forced**,
   so even the table's owner is filtered.
3. A query with no company set must return **nothing**, never everything.
4. A query as company A that asks for company B's rows must return nothing.
5. The Durable Object's name decides whose state it holds, so the name is built
   from the validated company, never taken raw from the caller.

## What the tests prove, honestly

- `app.test.ts` (runs anywhere, no key): the routes behave, and the routes pass
  the right company into the store. It uses a fake store that filters like RLS.
  It does **not** prove Postgres enforces the wall.
- `migration.test.ts` (runs anywhere): the migration keeps the parts the wall
  depends on (`ENABLE` + `FORCE`, `USING` + `WITH CHECK`, `current_setting(..., true)`,
  a role without `BYPASSRLS`).
- `rls.integration.test.ts` (runs only with `TEST_DATABASE_URL` set to a
  short-lived Neon branch): proves the wall against real Postgres, including the
  failing-first check: with `FORCE` removed, the owner can read every row.

## Out of scope

- Sign-in, real tenants, product data.
- Deployment configuration beyond a draft (`cloudflare.config.ts` is regenerated
  by `cf init` on the founder's account).
