# Payments and billing

Step 37. This is the design of `src/payments/`, what it enforces, and what is deliberately
not built yet. It is a library: nothing is wired into the API, the MCP server or the
Workflow (the exact proposed call sites are in `step-37-get-paid/NOTES.md`).

## The one rule

Payment happens **outside the AI**. The chat may show a link to our own payment page; it
never asks for, shows or carries payment details. The server checks whether a company has
paid on every call, and the company always comes from the signed-in caller, never from a
tool's input.

## Module map

| File | What it is |
| --- | --- |
| `money.ts` | Exact minor-unit operations on the core `Money` (bigint + currency): multiply, subtract, sum, clamp, and the safe integer a gateway's JSON can carry. No float is ever returned. |
| `pricing.ts` | The pricing configuration: plan id, shape (seat, organization, subscription or usage), currency, unit name, unit price, included units, overage on or off. Every field is required; **no field has a default and nothing in the code picks a model**. |
| `gateway.ts` | The `PaymentGateway` port: `ensureCustomer`, `reportUsage` (with an idempotency key). |
| `fake-gateway.ts` | The in-memory gateway the tests use: no network, no keys, and a repeated key returns the first receipt. |
| `stripe-gateway.ts` | The Stripe adapter **skeleton**: test mode only (a live key is refused), no network call, TODO placeholders for the Worker secrets. |
| `customers.ts` | One customer record per company, mapping our company id to the gateway's customer id. |
| `usage.ts` | The append-only usage row per accepted result and the store's key claim. |
| `billing.ts` | The service: meter an accepted result, build an invoice from the caller's own rows. |
| `paid-check.ts` | The pure `isPaid(company, now)` and the `assertMayStartWork` guard. |
| `payment-link.ts` | The signed, expiring link to our own payment page, the URL-mode elicitation shape, and the strict schemas that refuse anything but a token. |
| `credits.ts` | Append-only disputes and credits: a credit is a new row that points at the usage row; it never edits it. |

## Money

- Integer minor units (`bigint`) with an explicit currency, from `core/money.ts`. No float
  anywhere, and two currencies are never added: a mixed invoice is refused, a credit in
  another currency is listed but not applied.
- A usage row keeps the unit price **in force when the result was accepted**, so a later
  price change does not rewrite history.
- Included units are applied at invoice time, in accepted order (earliest first).

## Never billed twice: the layers

1. `usageIdempotencyKey(companyId, acceptedResultId)` is the same on every retry.
2. The usage store **claims the key once**; a retry finds the first row and returns it.
3. The gateway also receives the key, so even a crash between our two writes cannot
   charge twice: Stripe would dedupe the second send. An unfinished claim is settled by
   reconciliation against the gateway's events, never reported as success or failure.

Only an **accepted** result is billed: a rejected result is refused with `not-accepted`
and writes no row.

## The paid check

| State | Read | Start new work | Next step |
| --- | --- | --- | --- |
| `trial` | yes | yes while the trial end is in the future | none; when it has ended, choose a plan |
| `active` | yes | yes while the paid period is in the future and within the limit | none; renew when the period ends |
| `past_due` | yes | no | update the payment method |
| `canceled` | yes | no | choose a plan |

Missing or unreadable dates fail closed (no start). Reading is always allowed: the books are
the customer's own records. `assertMayStartWork` throws `Refused("payment-required")` with the
next step, which is what a route, a tool or a Workflow start catches and turns into the
payment link.

## Where it must be called (not wired yet)

- `src/tools/registry.ts`, `callTool`, before a tool whose action is `start_close`:
  one place covers the worker, the MCP server and the public API.
- `src/workflow/close-api.ts`, `/close/start`, before `binding.create`.
- `src/workflow/monthly-close.ts`, `start`, before the first step (the deepest guard).
- When a tool refuses with `payment-required`, `src/mcp/server.ts` answers with
  `paymentElicitation(link)` (URL mode), and other faces return `paymentFallbackText(link)`.

## Payment by elicitation

1. A paid check says `mayStartWork: false` with a `nextStep`.
2. The server builds `signPaymentLink({ secret, request: { companyId: caller.companyId, purpose, baseUrl }, now })`.
   The link is signed (HMAC), expiring (15 minutes by default) and points at **our own page**.
3. The MCP connector returns a URL-mode elicitation (`{ mode: "url", url, message }`); apps
   without elicitation get the same URL as text.
4. The person pays in the browser on our page. The page accepts one signed token
   (`paymentPageRequestSchema`), checks the expiry and that the signed-in person may act for
   the token's company (that check lives outside this module), and only then shows the
   gateway's own payment form.
5. The gateway's webhook updates the subscription state the paid check reads (the webhook
   handler is a TODO in the Stripe skeleton).

No function in `payment-link.ts` accepts a card field: the schemas are strict, and the test
also scans the module's code (comments and strings stripped) for card-like identifiers.

## Disputes and credits

- A dispute is an append-only list of events: `opened`, then one `decided` (upheld,
  rejected or withdrawn). Its state is folded from the events, so a second decision is
  refused as `already-decided`.
- Upheld writes a **credit row** with a positive amount and currency, referencing the
  dispute and the usage row. The original usage row is never edited or deleted.
- The invoice shows the credit as a subtraction and reports any remainder as a balance to
  carry forward, not as a payout.

## Honest limits

- The gateway is a fake in the tests. The Stripe adapter is a skeleton: no Stripe sandbox
  call, no meter, no webhook, no products or prices were created.
- No persistence: the stores are in memory, shaped like tables; the Neon adapters and
  migrations are not written.
- The payment page itself (HTML, sign-in, the form) is not built; only the signed link and
  the elicitation shape are.
- Included units and credits are applied at invoice time from the configuration and the
  credit rows. A real invoice is frozen when issued; that step is not built.
- Cross-process customer creation relies on one row per company in the store; the
  in-process in-flight map is not a distributed lock.
- No tax, no invoices as legal documents, no refunds through the gateway.
