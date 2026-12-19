# Integration audit (step 45)

> **16 Dec 2026, honest answer: nothing yet.** No customer has built anything on Ledger Desk. The pilot shops use the WhatsApp worker and the end-of-day list; none uses the API, a webhook, an export or the Claude connector in their own work.

| Customer | What they built on us | What they depend on | Switching cost | Source |
| --- | --- | --- | --- | --- |
| Pilot shops | nothing built on us | the daily list and balances on WhatsApp | low: their old register still works | usage data (step 25), pilot conversations |

## The QuickBooks adapter (founder's "18a")

- Built against a fake QuickBooks that behaves like the sandbox; passes the same contract tests as `native-neon` (`product/test/contract/quickbooks.test.ts`).
- **Not yet run against Intuit's sandbox.** Needs an Intuit developer account (free), a sandbox company and its tokens in `.env`, then `npm run qbo-sandbox`. Paste its PASS/FAIL lines here with the date.
- **Not yet in production.** Intuit reviews an app before production keys; start that review only after the sandbox run passes, and only if a real shop uses QuickBooks (none of the pilot shops does, as far as we know: "unknown", to ask).
- The invoice-and-payment mapping is an accounting draft: a qualified accountant signs it first.

## Deep integration on the public API

Not built. The planned one is a webhook telling a shop's accountant that a month is ready to sign. It waits until a shop has an accountant who wants it (evidence rule: asked for by a real person).
