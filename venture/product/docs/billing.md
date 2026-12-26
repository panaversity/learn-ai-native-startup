# Billing

A shop pays for a month its accountant signed. The plan, the prices and why: `venture/docs/pricing.md`.

## The way of the money

1. The owner opens `/billing` and goes on to **Stripe's own page**. We never see a card, and no chat ever asks for one.
2. Stripe tells us at `/events/stripe` that something changed. We check the signature, and then **ask Stripe what is true now**. An old, repeated or forged message can't change a plan. The shop is the one we made that customer for.
3. The accountant signs, and the month is booked. The ten-minute look writes one row in `charges`: one shop, one month, one row.
4. The month is reported to Stripe as one unit of its size. **Its name is always `month:<shop>:<period>`,** so sending it twice is one charge.
5. Stripe makes the invoice. Our test plays Stripe's side and reads that invoice.

## The check that a shop has paid

`unpaid()` in `src/tenant.ts`, asked in the database each time, on our side:

| Way in | Where it is asked |
| --- | --- |
| Our pages and our own API | `src/api.ts`, `src/records-page.ts`: 402 with the address of the page |
| A key of the shop's software | `src/platform/public-api.ts`: 402 `PAYMENT_NEEDED` |
| An AI app | `src/mcp.ts`. If the app can open a page (MCP's URL-mode question), it asks the person to go there. If not, they get the link in words |
| A chat message, WhatsApp too | `receive` in `src/closebook-worker.ts` |
| A process, whoever starts it, the schedule too | `startClose` |

In an AI app the refusal links to `/plans`, which explains and sells nothing: OpenAI's directory forbids a link to a page where one buys. Our own pages and API link to `/billing`.

Only new work is stopped: `NEW_WORK` in `src/billing/plans.ts`. **A new tool that costs money goes in there.** Bank lines still come in, because they are the shop's records.

## When an answer from Stripe gets lost

- We write down the moment of the first try, before it. In the 23 hours after it, we send the same month again under the same name.
- After that Stripe may have forgotten the name, so we stop, log `billing.unsure`, and `npm run disputes` lists the month. A person looks at Stripe.
- A credit has no such limit: we look through the customer's credits before giving one.

## Test mode, step by step

Everything above is tested with a made-up Stripe. **It has never spoken to the real one.** To do that you need a free Stripe account in test mode. No money moves, and no card is needed: Stripe has test cards.

1. Put the test key in `.dev.vars` as `STRIPE_KEY=sk_test_...`. Never in the chat, and never in Git. A live key is refused until somebody sets `STRIPE_LIVE` to `yes`.
2. Make the prices:

```bash
npm run stripe:setup
```

3. Put its last line in `.dev.vars` too.
4. Let Stripe's own tool pass on its messages. It prints the value for `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:8787/events/stripe
```

5. Then: sign up, choose the plan with a test card, close a month, sign it, wait ten minutes, look at the meter in Stripe, dispute it on `/billing`, decide it, and see the credit:

```bash
npm run disputes -- --company ID --period 2026-11 --outcome upheld --answer "We looked, and you are right"
```

## Not done

- Tax on invoices, other currencies, and refunds to the card (we give credits).
- The payment company's fee isn't in the contribution statement.
- Stripe takes a report for a month at most about a month after it was signed. If ours are held up for longer, a person must bill by hand.
