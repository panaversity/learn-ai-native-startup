# The API and integrations

This page is for a developer on your team who wants your own software to work with
Ledger Desk. It describes the two APIs that exist in the product - the small session API
and the company-key public API - plus scoped keys and signed webhooks. It is checked
against `src/tenant/api.ts` and `src/api/public-api.ts`.

## Two APIs, two jobs

1. **The session API** (`/api/v1`, in `src/tenant/api.ts`): a person signed in through
   Better Auth, acting as themselves.
2. **The company-key API** (`/api/v1`, in `src/api/public-api.ts`): your software or
   another agent, holding an API key that identifies one company.

Both take the company from the credential, never from the request body. A company id sent
in a body or a header is data and is never used.

## The session API

| Method and path | What it does | Who may call it |
| --- | --- | --- |
| `GET /api/v1/whoami` | Returns your company id and role | Anyone signed in |
| `POST /api/v1/closes/approve` | Checks that you may approve, and acknowledges the period | Owner or reviewer |
| `POST /api/v1/expenses` | Checks that you may record an expense, and acknowledges the amount | Owner |

A request with no valid session gets `401`. A member without the right role gets `403`.
Today the two write routes check your role and return an acknowledgement with the period
or amount; the governed action itself runs through the tool layer and the door, which keeps
the audit record.

## The company-key API

| Method and path | What it does |
| --- | --- |
| `GET /api/v1/openapi.json` | The OpenAPI description, generated from the tool layer (never hand-written) |
| `POST /api/v1/tools/<tool-name>` | Calls one tool as the key's company |

Example:

```http
POST /api/v1/tools/get_close_status
Authorization: Bearer <your company key>
Content-Type: application/json

{ "period": "2026-11" }
```

The response is the tool's structured result. Only tools the model can see are callable
here; the screen-only review tools answer `404`.

| Status | Meaning |
| --- | --- |
| `200` | The tool's result |
| `400` | Invalid input, or a refusal from the door |
| `401` | Missing, unknown or revoked key |
| `403` | The key's role or scope may not do this |
| `404` | Unknown tool |
| `405` | Wrong method |
| `429` | Rate limited |

## API keys

- Only an **owner** may issue or revoke a key.
- A key is shown once when it is issued. We store only its hash (SHA-256), never the key.
- A key carries a role and a list of scopes (actions). The role is checked again on every
  call, so a key can never do more than its role allows, whatever its scopes say. Our
  policy is that an owner's key may carry any action, a reviewer's reading and approving,
  and a viewer's reading only.
- A revoked key is refused at the very next check - including inside the door, which reads
  the key's role fresh.
- Each key is rate-limited with a sliding window, so one customer's software cannot
  exhaust the platform. The limit value is still a proposal (60 calls a minute).

## Webhooks

Your software can subscribe to events: `close.waiting_for_you`, `close.ready_to_approve`,
`close.completed` and `close.timed_out`.

- Events are designed to carry ids and a fixed summary, never the contents of your
  records.
- Each delivery is signed: the body is hashed with your webhook secret (HMAC-SHA256) and
  sent as the `x-signature` header, with the event id in `x-event-id`.
- Deliveries are retried (three attempts by default). The event id is the key: a delivery
  already recorded is never sent again, so your receiver can act once even when a retry
  reaches it twice.
- Verify the signature before trusting a delivery, and deduplicate by `x-event-id` on your
  side.

## What is not built yet

- There is no public developer documentation site; the OpenAPI document is the contract.
- The rate limit is a proposed number, not a decided one.
- Key management is a service with no product screen today: an owner issues and revokes
  keys through it, but you will not find a keys page in the screens.
- Which events a customer may subscribe to is fixed in the platform policy draft, not yet
  agreed with a customer.
