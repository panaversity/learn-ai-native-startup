# Payments from abroad (questions, not answers)

**DRAFT - not legal advice - lawyer review pending.**

21 Dec 2026. Written for a founder based in Pakistan selling in other currencies. **Every
line is an OPEN question.** Nothing here is a fact about the law, a bank, a processor or a
tax rule: those change, and none has been checked for this venture yet. Do not act on a
forum post, a blog, a video or another AI's answer; ask a bank, a qualified tax adviser or a
lawyer, and record the answer with its source and date in `venture/docs/decision-log.md`.

What the repo does say: the price hypothesis is in PKR (PKR 2,500 per shop per month) and the
FX rate used so far (280 PKR/USD) is an **assumption**, not a measured rate
(`venture/docs/first-price.md`, `venture/docs/unit-economics.md`).

## Where to check (official only)

| Source | Why |
| --- | --- |
| Your bank's business banking desk | The account, documents and any export-remittance requirement are bank-specific |
| [State Bank of Pakistan](https://www.sbp.org.pk) | Foreign exchange rules and circulars |
| [Federal Board of Revenue](https://www.fbr.gov.pk) | Tax registration, sales tax and withholding |
| [Stripe: global availability](https://stripe.com/global) and [Stripe docs](https://docs.stripe.com) | Whether Stripe serves a company registered where yours is |
| One processor's official site (for example [Wise](https://wise.com)) | Fees, currencies and payout times - read the country page, do not assume |

## The questions

Status: every row is **OPEN** until a bank, adviser or lawyer answers it in writing.

### Entity, account and paperwork

| # | Question | Why it matters | Ask |
| --- | --- | --- | --- |
| 1 | Which account can my registered company use to receive foreign currency, and does the bank require an export or services registration first? | Money sent to the wrong account type can be held or returned | Bank |
| 2 | Which documents does onboarding need (incorporation, tax number, address proof, beneficial owners)? | A blocked account means no invoice can be paid | Bank |
| 3 | Must each foreign invoice be supported by a contract and an invoice in a particular form? | A missing document can delay or block the receipt | Bank / adviser |

### Processors and currency

| # | Question | Why it matters | Ask |
| --- | --- | --- | --- |
| 4 | Is Stripe available for a company registered in Pakistan? If not, which processors are, and can they accept cards issued abroad? | The whole payment page depends on it | Processor / bank |
| 5 | Should I invoice in PKR or in the customer's currency, and may I hold a balance in USD? | It changes who bears the exchange risk | Bank / adviser |
| 6 | Which exchange rate applies: the card network's, the bank's on the payout date, or the State Bank's? Who bears the difference? | A 2-5 percent swing can erase a thin margin | Bank / adviser |
| 7 | If a customer abroad pays a PKR invoice by card, what conversion do they see and who charges it? | The customer's bill and my receipt can differ | Processor |
| 8 | What are the payout time, the fees and the minimum amount for each route? | Cash flow and pricing | Processor / bank |

### Tax

| # | Question | Why it matters | Ask |
| --- | --- | --- | --- |
| 9 | Is exported bookkeeping/software service zero-rated, exempt or taxed for sales tax, and what filing proves it? | Wrong treatment means a bill later | Tax adviser |
| 10 | Does a foreign customer remittance carry withholding tax, and can a certificate reduce it? | It changes what actually arrives | Tax adviser |
| 11 | Does the customer's country withhold tax on the payment, and does a treaty between that country and Pakistan reduce it? | The customer may deduct it before sending | Tax adviser / lawyer |
| 12 | What tax number must be on the invoice, and how is the income declared? | Compliance and evidence | Tax adviser |

### Compliance, refunds and operations

| # | Question | Why it matters | Ask |
| --- | --- | --- | --- |
| 13 | What KYC and anti-money-laundering checks will the bank and the processor run on my company and on my customers? | Onboarding can take weeks | Bank / processor |
| 14 | Which countries or customers must I refuse or screen? | Sanctions rules bind the bank and me | Lawyer / bank |
| 15 | How is a refund made to a customer abroad, in which currency, and who bears the chargeback and its fee? | A disputed month abroad is money out of my pocket | Processor / lawyer |
| 16 | What records must I keep for each foreign receipt (contract, invoice, bank advice, tax filing) and for how long? | The evidence is the defence | Tax adviser |
| 17 | If the customer pays through a merchant of record, who is the seller for tax and who is liable for refunds? | It changes the tax and the contract wording | Tax adviser / lawyer |

## What to do with the answers

For each question, write in the decision log: the answer, the source (page and date), who gave it, and what would change it. Keep the bank's and adviser's written replies in `venture/evidence/` (redacted if they hold personal details). Until then, no foreign invoice is sent and no payment route is promised.
