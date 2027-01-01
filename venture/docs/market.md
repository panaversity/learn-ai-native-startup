# The market

**Pakistan version of 2026-12-28, written by the AI co-founder** after the founder chose the first country. It replaces a draft with United Kingdom figures, which is in Git history (commit `d1adad9`). The links come from web search. The AI read search summaries, **not the pages**: the sites are blocked where it runs. The founder then opened each one and checked it (table at the end). Anything marked *assumption* has no source. PKR is Pakistani rupees.

**First market: Pakistan, one city first.** The founder's choice: shopkeepers can be found there, and the accountant knows its law.

**Price since 2026-12-28:** the founder set PKR 6,000 a month ([first price](first-price.md)), not the 10,000 assumed below. At that price the three sizes shrink to 60%: ten shops are PKR 720,000 a year, 13,731 shops about PKR 0.99 billion, and all retail shops about PKR 200 billion.

## 1. Competitors in four tiers

| Tier | Who | Serves | How they charge | Why they win and we don't |
| --- | --- | --- | --- | --- |
| Direct | The shop's present bookkeeper or part-time accountant | The same shops | No published price found. Step 12 asks | The owner trusts them already, and they know the shop |
| Direct | A tax consultant who files the yearly return | Shops that file | No published price found | They deal with the tax office, which is what the owner fears |
| Indirect | Doing nothing, a paper ledger or a spreadsheet | Most small shops *(assumption)* | Free | It costs nothing today, and nobody has to change |
| Indirect | [Moneypex](https://www.moneypex.com/pk/accounting) | Pakistani businesses | PKR 2,000, 4,500 or 6,000 a month | Local, cheap, and does e-invoices |
| Indirect | [AI Munshi](https://www.saasworthy.com/product/ai-munshi/pricing) | Small shops | PKR 1,000 to 2,000 a month | Billing, ledger and stock in one place, and it works offline |
| Possible acquirer | [Intuit QuickBooks](https://quickbooks.intuit.com/global/resources/product-update/intuit-ai-agents-quickbooks/) | Small businesses and accountants worldwide | Subscription, in dollars | Its accounting agent already sorts, matches and helps reconcile |
| Adjacent | [DigiKhata](https://www.techjuice.pk/punjab-shopkeepers-boycott-digikhata-over-months-of-unpaid-dues/), a ledger app that also handles payments | Shopkeepers | Not confirmed | It is already on the shopkeeper's phone |
| Adjacent | Banks and wallets with QR payments | Shops | Not confirmed | They already hold the payment data |

**Systems our buyers may already run.** QuickBooks has a public API ([Intuit](https://developer.intuit.com/)) and an app marketplace ([Intuit](https://apps.intuit.com/)). We found no public API or marketplace for Moneypex, AI Munshi or DigiKhata; that means not found, not that none exists. This supports starting native: there may be nothing local to piggyback on.

**A warning from this market.** Botkeeper, an AI bookkeeping company in the United States, [announced its closure](https://www.cpapracticeadvisor.com/2026/02/09/botkeeper-is-closing-its-doors/177677/) in February 2026 after about 11 years, reportedly after losing income concentrated in a few large accounting firms. Our beachhead is reached *through* bookkeepers, so the same risk applies to us.

## 2. The five that matter most

**The case for each, as its best salesperson would put it**

1. **The present bookkeeper:** "I know your shop, I come when you call, and I have done this for years."
2. **Doing nothing:** "The shop is open and there's money in the bank. The new fixed tax asks for one per cent of sales, so why pay for books?"
3. **AI Munshi:** "Everything on one phone, for the price of a few cups of tea a week. No accountant needed."
4. **Moneypex:** "Real accounts, made for Pakistan, from PKR 2,000 a month."
5. **DigiKhata:** "Your customers' credit is already in here. Why open anything else?"

**What public reviews complain about**

| Theme | Where | What it could mean for us |
| --- | --- | --- |
| Payments stuck for months, and a helpline that doesn't answer | [DigiKhata, Punjab, 2026](https://www.techjuice.pk/punjab-shopkeepers-boycott-digikhata-over-months-of-unpaid-dues/) | Never hold a shop's money, and let a person answer |
| Books late, sometimes by months | [Bench reviews](https://uk.trustpilot.com/review/bench.co) (United States) | A date we keep may matter more than AI |
| Rising prices and hidden charges | [QuickBooks reviews](https://www.g2.com/products/quickbooks-online/reviews) (worldwide) | A fixed price, stated up front |

The DigiKhata complaints are about a government ration payment scheme, not its ledger. We found no independent reviews of Moneypex or AI Munshi, and none of a shop's own bookkeeper. Reviews come from people who chose to write one, so they don't measure how common a problem is.

## 3. Market size, smallest first

**Headline: SOM of PKR 1.2 million a year.** It is limited by how many closes our one accountant can check, not by demand.

| Step | Calculation | Result | Source or assumption |
| --- | --- | --- | --- |
| Price | | PKR 10,000 a month, 120,000 a year | *Assumption.* It sits between local software (PKR 1,000 to 6,000) and a junior accountant's pay (about PKR 36,000 a month: [Payscale](https://www.payscale.com/research/PK/Job=Junior_Accountant/Salary/dd9615d3/Bookkeeping), 435,000 a year). Steps 12 and 13 test it |
| **SOM** | 10 accountant hours a month ÷ 1 hour a close = 10 shops × PKR 120,000 | **PKR 1.2 million a year** | Hours: the low end of the 2 to 3 a week the founder reports. One hour a close is an *assumption* |
| Documented retailers | Retailers and restaurants linked to the tax office's till system | 13,731 | [BOL News](https://bolnews.com/business/fbr-integrates-13731-retailers-restaurants-with-pos-system), October 2026 |
| **SAM** | 13,731 × PKR 120,000 | **about PKR 1.65 billion a year** | |
| **TAM** | 2,779,899 retail shops × PKR 120,000 | **about PKR 334 billion a year** | [Economic Census 2023, table 7](https://www.pbs.gov.pk/sites/default/files/ec/tables/Table_7.pdf) |

**Why the SAM uses the small number.** An official said that [600,000 of 4.3 million retailers](https://www.dawn.com/news/2033868) file a tax return. If one in ten of those paid someone every month (*assumption*, with nothing behind it), the SAM would be 60,000 shops and PKR 7.2 billion. We don't use it.

**What a sceptical investor would say**

- The 13,731 includes restaurants and large chains, some too big for us. It also leaves out small shops that do keep books. It is a stand-in, not a count of our buyers.
- The TAM counts shops that will never pay for books. It is a ceiling, and no more.
- We found no figure for how many shops pay an outside bookkeeper, or what they pay. That is the most important gap, and only interviews can fill it.
- PKR 10,000 is more than any local software above. A shopkeeper will ask why.
- Nothing here is about one city. We found no count by city.

## 4. Who decides

All of this is a guess until step 12.

| Role | Person | What they want |
| --- | --- | --- |
| Holds the budget | The shop owner | No surprises, and less evening work |
| Influences | The bookkeeper | To keep the client, and to lose the chasing |
| Influences | A shop manager or family member who handles the paper | An easy way to send bills |
| Can block | The bookkeeper or year-end accountant | To trust the numbers, because they sign or file on them |

The bookkeeper appears twice. If they see us as a rival, this route closes.

## 5. Three trends

| Trend | Effect | Why |
| --- | --- | --- |
| **Rules:** since June 2026 small traders can choose [a fixed tax](https://www.dawn.com/news/2005581/govt-unveils-fixed-tax-scheme-for-small-traders): 1% of sales, at least PKR 25,000 a year, for turnover up to PKR 200 million, reportedly without till integration or routine audits | **Headwind, the strongest here** | A shop taxed on its sales has less need of full books for tax. Whether the scheme still asks for books wasn't confirmed: **ask the accountant** |
| **Technology:** shops are taking QR payments. The State Bank counted [over 2.6 million merchants](https://www.sbp.org.pk/psd/pdf/PS-Review-Q3FY26.pdf) registered by March 2026 | Tailwind | More sales leave a digital line that a worker can match. But officials say that many markets still prefer cash |
| **People:** traders say the ordinary return is [too complex to fill in without a consultant](https://profit.pakistantoday.com.pk/?p=211217) | Tailwind | Shops outside the fixed tax already need help |

**Where this file is too optimistic:** it assumes that a shop pays PKR 10,000 when software costs 2,000, that a review takes one hour, and that shops on the fixed tax still want books. None has evidence.

**What it means for us.** "Your tax needs it" may be a weak reason to buy here. The stronger one would be the owner's own: knowing what is in the till, what is owed and whether each branch makes money. The interviews must find out which one is real.

## 6. The road to scale

**The founder's target (2026-12-28): small but profitable, 100 to 300 shops, starting in one city.** The founder values a firm like this at 1× its yearly revenue, so the target is worth PKR 12 to 36 million. The reason: it is a service with an AI model behind it, and 2× or 3× would first need a software-like margin and customers who stay, both proven.

| Shops | Monthly revenue | Yearly revenue | Share of the SAM (13,731) | Accountant hours a month at 1 hour a close | At 15 minutes a close |
| --- | --- | --- | --- | --- | --- |
| 10 (our SOM) | PKR 100,000 | PKR 1.2 million | 0.07% | 10 | 2.5 |
| 100 | PKR 1 million | PKR 12 million | 0.7% | 100 | 25 |
| 300 | PKR 3 million | PKR 36 million | 2.2% | 300, about two full-time accountants | 75 |

| Yearly revenue | Value at 1× | At 2× | At 3× |
| --- | --- | --- | --- |
| PKR 12 million | 12 million | 24 million | 36 million |
| PKR 36 million | 36 million | 72 million | 108 million |

The multiples are *assumptions*. The founder uses 1×; the others show what proof would be worth.

**So the market is big enough for this target; the accountant's time is the limit.** At one hour a close, 10 hours a month carry 10 shops, not 100. Either a review gets much faster, or the price pays for more accountants.

**If it goes well, the next markets**

1. **A second city**, with the same rules and the same accountant. No count by city yet.
2. **Other small businesses in Pakistan.** The census counted about [7.1 million places of work](https://www.pbs.gov.pk/sites/default/files/ec/tables/Table_1.pdf), and most don't pay for books.
3. **Accounting firms** that pay us to prepare closes. Their number and price are unknown.

**The founder's verdict** (2026-12-28): yes, the market is big enough for 100 to 300 shops. The biggest obstacle is winning customers and their trust to pay: getting a shopkeeper to pay for a monthly close.

**The co-founder adds a second one:** the accountant's hours in the table above. Winning 100 shops doesn't help if one person can check only 10.

**A sceptic's reply:** "At PKR 10,000 a shop, one accountant hour, the model's cost, the payment fees and the support calls all come out of it. Show me one close that made money before you talk about three hundred."

## Sources to open

The founder reports opening every link on 2026-12-28, with these answers.

| # | Link used for | Opened, and says this? |
| --- | --- | --- |
| 1 | [Moneypex](https://www.moneypex.com/pk/accounting): PKR 2,000, 4,500 and 6,000 a month | Yes |
| 2 | [AI Munshi](https://www.saasworthy.com/product/ai-munshi/pricing): PKR 1,000 to 2,000 a month | Yes |
| 3 | [Intuit](https://quickbooks.intuit.com/global/resources/product-update/intuit-ai-agents-quickbooks/): an accounting agent that sorts and matches | Yes |
| 4 | [DigiKhata](https://www.techjuice.pk/punjab-shopkeepers-boycott-digikhata-over-months-of-unpaid-dues/): shopkeepers' boycott over unpaid dues | Yes |
| 5 | [Intuit developers](https://developer.intuit.com/) and [apps](https://apps.intuit.com/): an API and a marketplace | Yes |
| 6 | [Botkeeper](https://www.cpapracticeadvisor.com/2026/02/09/botkeeper-is-closing-its-doors/177677/): closing after about 11 years | Yes |
| 7 | [Bench reviews](https://uk.trustpilot.com/review/bench.co): books late | Yes |
| 8 | [QuickBooks reviews](https://www.g2.com/products/quickbooks-online/reviews): rising prices | Yes |
| 9 | [Payscale](https://www.payscale.com/research/PK/Job=Junior_Accountant/Salary/dd9615d3/Bookkeeping): PKR 435,000, and is it a year? | Yes. It is a year |
| 10 | [BOL News](https://bolnews.com/business/fbr-integrates-13731-retailers-restaurants-with-pos-system): 13,731 | Yes, but these are retailers linked to the till system, not all shops |
| 11 | [Census table 7](https://www.pbs.gov.pk/sites/default/files/ec/tables/Table_7.pdf): 2,779,899 retail shops | Yes |
| 12 | [Census table 1](https://www.pbs.gov.pk/sites/default/files/ec/tables/Table_1.pdf): about 7.1 million | Yes |
| 13 | [Dawn](https://www.dawn.com/news/2033868): 600,000 of 4.3 million file | Yes |
| 14 | [Dawn](https://www.dawn.com/news/2005581/govt-unveils-fixed-tax-scheme-for-small-traders): the fixed tax, 1%, PKR 25,000 and 200 million | Yes |
| 15 | [State Bank](https://www.sbp.org.pk/psd/pdf/PS-Review-Q3FY26.pdf): over 2.6 million merchants | Yes |
| 16 | [Profit](https://profit.pakistantoday.com.pk/?p=211217): the return is too complex without a consultant | Yes |
