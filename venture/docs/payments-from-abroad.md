# Payments from customers abroad

**The first shops are in Pakistan and pay by bank transfer** (the founder, 2027-01-01), so nothing comes from abroad yet.

**Open: the country where our company is registered.** There is no company yet. Which processors serve it, their fees and how fast they pay out all depend on it. **We don't guess, and the AI couldn't open these pages from its computer.** The founder checks each one and writes the date.

## Check first: can we use Stripe at all?

| Question | Where the official answer is | Our answer | Read on |
| --- | --- | --- | --- |
| Does Stripe open accounts for companies registered in our country? | https://stripe.com/global | **No:** Pakistan isn't in the list of countries at sign-up, as the founder saw. If the company is registered elsewhere, look again | 2027-01-01 |
| Its fees there, for cards from abroad and for changing money | https://stripe.com/pricing, with our country chosen | | |
| When does the money reach our bank? | https://docs.stripe.com/payouts | | |
| In which currencies can we charge, and be paid out? | https://docs.stripe.com/currencies | | |
| What may we not sell? | https://stripe.com/legal/restricted-businesses | | |

**If Stripe isn't there:**

- A processor that is licensed in our country: the central bank's own list of licensed payment companies.
- A **merchant of record**: a company that sells to the customer in its own name, collects the sales tax and pays us the rest. Ask each one if it accepts sellers from our country, and if a service that a person signs is allowed: many take only software.
- An invoice and a bank transfer. It is honest work for the first five customers.
- A company in another country. That is a decision about law and tax, not about payments. Take an adviser first.

Changing the processor means one file, `product/src/billing/stripe.ts`, and the test that plays the other side.

## Before the first invoice abroad

- [ ] Are we allowed to receive foreign money, and must we report it? Our central bank and a local adviser
- [ ] Which sales tax or VAT does the customer's country want from us? Its tax office
- [ ] Is a tax withheld when they pay us, and is there a treaty?
- [ ] Are the customer and their country free of sanctions?
- [ ] In which currency do we quote? Who bears the difference?
- [ ] What must be on an invoice, here and there?
