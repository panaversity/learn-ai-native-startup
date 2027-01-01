# Step 37: Get Paid — Notes

**Done when:** a signed month is charged once and only once, a shop that hasn't paid can read and start nothing, and no card ever comes near a chat.

**Status on 2027-01-01:** the whole flow has run in Stripe's test mode, by the founder: signed up, paid with a test card, one month closed and signed, told to Stripe, disputed, upheld, credited. It shows the flow only. Real shops will pay by bank transfer first, and nobody has paid for real yet.

## What was done

- Billing: `venture/product/src/billing/`, explained in `docs/billing.md`. A bill of PKR 5,000 for each signed month, once. Half for a month that can't be signed without its bills.
- Bank transfer for the first shops: a person writes down what arrived, with `npm run bills`. The card way through Stripe is there beside it.
- The paid check in the tenant module, asked at every way in: page, API, key, AI app, chat, WhatsApp, process, schedule.
- An AI app sends the person to our own page through MCP's URL-mode question. An app that can't gets the same link in words.
- Disputes, decided by a person. Upheld: a credit, and the month counts as corrected in our own numbers.
- `/billing` for the owner (`billing-page.png`, made-up shop), and `npm run stripe:setup`, `disputes`.
- The paperwork, all drafts with open brackets: `venture/docs/pricing.md`, `order-form.md`, `terms.md`, `renewal.md`, `payments-from-abroad.md`.
- **Not read:** the book's lessons 37.4 to 37.6 and Stripe's website. We worked from Stripe's own library, whose types say what each call takes.

## Tests

| The step asks | Test in `test/billing/` |
| --- | --- |
| A rejected result is never charged | "nothing for a month that was sent back, that waits, or that was signed before the plan began". Nor half: "never for a month that the accountant sent back, that we stopped, or that we never began" |
| A repeated report charges once | "once, however often we look and report", and "the report arrived and its answer didn't" |
| Unpaid: reads, starts nothing | "page, API, key, AI app, chat, process and schedule", and "has 14 days: then no new work, until the money is there" |
| No other shop's usage on an invoice | "one shop's month never reaches another's invoice" |
| An upheld dispute gives a credit | "PKR 500 comes back for each mistake, once, the shop is told" |

## What surprised us

- **A customer who disputes at the wrong moment could have paid without getting it back:** the report had arrived, its answer hadn't, and the dispute then stopped us from ever finding out. Now that report is settled first, and the credit follows.
- The billing page fell over for exactly the shops that pay: their plan has no end date. A test found it.
- What the payment company says in a message needn't be true any more when it arrives. So we only take the hint, and ask.

## Tenant isolation

- `subscriptions` and `charges` are behind forced row-level security. The Worker's login can't change a price, give more free time or decide a dispute: tested.
- Stripe names its customer, never our shop. We find the shop by the customer we made for it.
- A shop that still pays can't be deleted before its plan is ended.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Never twice, never for nothing | 8 | Lost answers are tested against a made-up Stripe. One whole run at the real one, in test mode |
| The paid check | 9 | Eight ways in, one test for all |
| Payment outside the AI | 8 | Tested on the wire. No real app has shown the question yet |
| The paperwork | 4 | Drafts. No lawyer, no country |

## Open, and only the founder can do it

- [x] **Choose the plan first, in your own words:** by use, for each signed month, on 2027-01-01. Paid after the signature
- [x] The price and the free time: PKR 5,000, and none
- [x] The whole flow in a processor's sandbox: Stripe's, in an account the founder already had from another learning project. The key goes in `.dev.vars`, never in the chat. Then the steps in `docs/billing.md`. (A new Stripe account lists no Pakistan, and Safepay hadn't opened our sandbox, both on 2027-01-01. So this shows the flow, and not how we will be paid by card)
  - [x] Signed up, and paid with Stripe's test card, by the founder on 2027-01-01: `stripe-1-plan-active.png`. The first time our code met the real Stripe
  - [x] The job, the accountant's signature (18:55:50 UTC) and the month told to Stripe nine seconds later (18:55:59). Times from `npm run billing:look`
  - [x] The shop disputed it (18:59:02), and the founder upheld it with one mistake, PKR 500: `stripe-3-dispute-upheld.png`
  - [x] The credit of PKR 500 reached Stripe, as the founder reports. There is no screenshot of Stripe's own page
  - **What the first real run found:** the demo stopped halfway and nobody could see where the month waited, so `npm run billing:look` now says it. And the dispute form stayed on the page with no month left to choose. Fixed
- [ ] The country, then the table in `payments-from-abroad.md`
- [ ] A lawyer for the terms, before anybody agrees to them
- [x] The talk: a customer says "your result was wrong, so we won't pay". **My answer, translated by the AI:** "I have noted what you said. We will take out the records and show you whether the two payments were wrong. If the mistake was ours, we give you a credit out of that month's fee. The rest stays due." **What came of it:** our terms gave back the whole month, and I chose PKR 500 for each mistake. The answer didn't say by when we reply: the terms say five working days, still in brackets
- [ ] If a pilot pays: a redacted invoice in `venture/evidence/payments/`
- [x] The ten practice questions, without AI: 10 / 10 on 2027-01-01, as the founder reports. Domains of misses: none
- [x] What I would do differently: write down at the very start, as two separate things, "no free month" and "the money comes after the signature", so that I don't mix them up later. (Translated by the AI.)

Practice: 10 of 10

## Reflection

- What I learned: a free month isn't a good idea, so the first month costs PKR 5,000 too, paid after it is signed. And the plan must be checked before each new piece of work. (Said in Roman Urdu. The AI translated it, and the founder confirmed when the money is due.)
- What was hard and how I got past it: I had mixed up two things, "PKR 5,000 from the first day" and "the money comes after the signature". I took them apart: no month is free, the first one is paid too, but the money comes after the accountant has signed. (Translated by the AI from Roman Urdu.)
- What I will learn next on my own: how to show a customer clearly, from the usage rows and the approvals, what happened when they dispute a bill. I will learn it from my accountant and from Stripe's documents about disputes. (Translated by the AI.)
