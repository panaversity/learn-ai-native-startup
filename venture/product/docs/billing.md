# Billing

A shop pays for a month its accountant signed: PKR 5,000. The plan, the prices and why: `venture/docs/pricing.md`.

## By bank transfer, for the first shops

A new shop can look around and starts nothing. A person here moves it on, with the tables' owner's login (`OWNER_URL`). The Worker can't.

| When | Command, after `npm run bills --` |
| --- | --- |
| See who has a plan, and which bills wait | nothing more |
| They signed the agreement | `--company ID --agree` |
| The money is in our account | `--company ID --period 2026-11 --paid 5000` |
| No bills came, so nobody can sign the month | `--company ID --period 2026-11 --half "What was missing"` |
| A dispute was upheld after they had paid, and we sent back what came off | `--company ID --period 2026-11 --given-back` |
| The plan ends | `--company ID --end` |

1. The accountant signs. Within ten minutes the owner gets one message with the bill. **It never holds an account number:** that is in the agreement, so a message with one isn't ours.
2. A bill that is older than 14 days stops new work, until a person has written down that the money came. A disputed bill stops nothing while we look at it.
3. `--half` is refused if we did no work on the month, if it reached the accountant, or if it was sent back or stopped. If the month is signed later, the other half is billed by itself.
4. An amount that isn't exactly what is owed is refused. A person looks at it first.

Write no bank reference, name or account number into CloseBook.

## By card, through Stripe

Built, and not used for real shops yet.

1. The owner opens `/billing` and goes on to **Stripe's own page**. We never see a card, and no chat ever asks for one.
2. Stripe tells us at `/events/stripe` that something changed. We check the signature, and then **ask Stripe what is true now**. An old, repeated or forged message can't change a plan. The shop is the one we made that customer for.
3. The accountant signs, and the month is booked. The ten-minute look writes one row in `charges`: one shop, one month, one row.
4. The month is reported to Stripe as one unit: a signed month, or a half. **Its name is always `month:<shop>:<period>`, with `:half` or `:rest` for a half,** so sending it twice is one charge.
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

Everything above is tested with a made-up Stripe. On 2027-01-01 the founder went through all the steps below at the real one, in test mode, and reports that the credit arrived too. For this you need a Stripe account in test mode. No money moves, and nobody gives a real card: Stripe has test cards.

1. Put the test key in `venture/product/.dev.vars`, as `STRIPE_KEY=sk_test_...`. Never in the chat, and never in Git. A live key is refused.
2. Start the demo. It makes the prices in your test account and gives Stripe its link for as long as it runs:

```bash
npm run demo -- --fresh --ready --stripe
```

3. **Sign up and pay:** open the link, sign in as `olive@example.com`, open `/billing`, choose the plan, and pay with Stripe's test card 4242 4242 4242 4242, any later date and any three digits. `/billing` then says "Your plan is active".
4. **Run a job and have it accepted:** answer the close's questions as Olive, and sign the month as `rae@example.com`, the accountant (`demo.md`).
5. **Metered:** within two minutes the month is on `/billing`, and in Stripe under the customer's usage. If it isn't, load the demo's database login as in step 7, and run `npm run billing:look`. It only reads: it says where the month waits, and gives the customer's address at Stripe
6. **Dispute:** on `/billing`, say what was wrong.
7. **Credit:** in a second PowerShell window, in `venture/product`, load the demo's own database login, and decide. The first `disputes` shows the shop's ID:

```powershell
. .\.demo\owner.ps1
npm run disputes
npm run disputes -- --company ID --period 2026-11 --outcome upheld --mistakes 2 --answer "We looked, and you are right"
```

Within two minutes the credit, PKR 500 for each mistake, is on the customer's balance in Stripe.

## Not done

- A numbered invoice or receipt for a bank transfer. What ours must say is for an adviser.
- Tax on invoices, other currencies, and refunds to the card (we give credits).
- The payment company's fee isn't in the contribution statement.
- Stripe takes a report for a month at most about a month after it was signed. If ours are held up for longer, a person must bill by hand.
