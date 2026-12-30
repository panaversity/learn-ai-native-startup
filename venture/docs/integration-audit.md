# Integration audit (step 45)

> **16 Dec 2026, honest answer: nothing yet.** No customer has built anything on Ledger Desk. The pilot shops use the WhatsApp worker and the end-of-day list; none uses the API, a webhook, an export or the Claude connector in their own work.

| Customer | What they built on us | What they depend on | Switching cost | Source |
| --- | --- | --- | --- | --- |
| Pilot shops | nothing built on us | the daily list and balances on WhatsApp | low: their old register still works | usage data (step 25), pilot conversations |

## The QuickBooks adapter (founder's "18a")

- Built against a fake QuickBooks that behaves like the sandbox; passes the same contract tests as `native-neon` (`product/test/contract/quickbooks.test.ts`).
- **Run against Intuit's sandbox: 7/7 PASS (founder's laptop, 19 Dec 2026, made-up sandbox company, Development keys).** Her terminal output, verbatim (the token is never printed):
  ```
  info  token: 603 characters, starts with "eyJh"
  info  realm: 16 digits
  info  item id: 4
  probe companyinfo: HTTP 200, intuit_tid 1-6b26f67d-2866accd0c0afd7e3475d122
  PASS  adds a customer and lists it
  PASS  posts an udhaar once
  PASS  the same key again is a duplicate (re-read before writing)
  PASS  reconcile finds it by its document number LD-d0e4f9bdc444dc773
  PASS  reads it back with the exact amount 500.10
  PASS  posts a repayment once
  PASS  reconcile finds the repayment (is PaymentRefNum queryable?)
  ```
  Two earlier tries the same evening were refused (HTTP 401) because of the .env values (quotes, a trailing comma, a company name for the item); the script now checks that shape first. Not a conformance claim: one run, one sandbox company, the port's own contract.
- **Not yet in production.** Intuit reviews an app before production keys; start that review only after the sandbox run passes, and only if a real shop uses QuickBooks (none of the pilot shops does, as far as we know: "unknown", to ask).
- The invoice-and-payment mapping is an accounting draft: a qualified accountant signs it first.

## Deep integration on the public API

Not built. The planned one is a webhook telling a shop's accountant that a month is ready to sign. It waits until a shop has an accountant who wants it (evidence rule: asked for by a real person).
