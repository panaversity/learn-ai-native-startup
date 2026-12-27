# Market and competitors

Draft, 19 Dec 2026; sources opened 20 Dec 2026. Every number marked **[verify]** is an assumption, not a measurement: I have not
opened its source, so each link is for the founder to open and check before this file counts.
The smallest defensible number is the headline, never the largest.

## 1. Competitors in four tiers

| Tier | Competitor | Who they serve | How they charge | Their strongest case (why the buyer picks them, not me) | Platform notes |
| --- | --- | --- | --- | --- | --- |
| Direct | Accounting software (QuickBooks, Xero) | Small businesses, through an accountant or on their own | QuickBooks Online: $0 free; $38 Simple Start; $85 Essentials; $140 Plus; $340 Advanced a month. Xero: $7 Lite; $32 Starter; $54 Standard; $82 Premium a month (USD list prices, opened 20 Dec 2026) + accountant fees | It is the system of record the bookkeeper already uses; switching costs are real | Verified pricing: https://quickbooks.intuit.com/pricing/ , https://www.xero.com/pricing/ . Public APIs: https://developer.intuit.com/ , https://developer.xero.com/ ; app marketplaces: https://quickbooks.intuit.com/app/apps/home/ , https://apps.xero.com/ |
| Direct | Local bookkeepers and accounting firms | Owners who outsource the work | Monthly retainer or per-filing | A person signs, knows the tax office, and is trusted; my AI cannot replace that trust yet | Their tools are the incumbents' |
| Indirect | Spreadsheet + a box of receipts | Owners who do it themselves | Free (their time) | It is already there and costs nothing; at midnight it is the only option | none |
| Indirect | The owner doing nothing until a tax deadline | Many owners | Deferred | No monthly fee, and the deadline forces action | none |
| Indirect | Bank and payment tools (statements, invoicing, POS reports) | Every business with an account | Free with the account | The bank already holds the money data, and a bank is trusted | [verify] which banks offer bookkeeping add-ons today |
| Possible acquirer | Accounting software vendors | - | - | Buying a working AI bookkeeping firm is cheaper than building it | Their marketplaces are also a distribution route |
| Possible acquirer | Banks, POS and payment processors | - | - | The books are adjacent to the money they already move | [verify] |
| Adjacent | POS vendors (for example Shopify's ecosystem) | Retailers | Bundle with the POS | The sales data is already there | https://apps.shopify.com/ [open] |
| Adjacent | Accounting firms adopting AI | Their clients | Retainer | They have the clients and the trust; AI makes them cheaper | They could also be my first customer |

**Where I could win:** the owner who is behind, does not have a bookkeeper, and cannot afford an accountant's full fee,
with a review-ready package and an evidence trail. That is a hypothesis until step 12.

## 2. What their customers complain about

**QuickBooks Online:** grouped from selected G2 review excerpts pasted by the founder on 20 Dec 2026 (https://www.g2.com/products/quickbooks-online/reviews). The page refuses an automated read (HTTP 403), so the AI could not confirm each excerpt; the founder must open the page and check them. Selected excerpts, not a representative sample. No reviewer's name is copied.

| Grouped complaint | Competitor | Evidence from reviews | What it suggests for us |
| --- | --- | --- | --- |
| Confusing navigation | QuickBooks Online | Complex tasks and hard-to-find features | Simple, guided flow |
| Syncing and reliability | QuickBooks Online | Bank transaction syncing issues | Show unmatched lines clearly |
| Slow performance | QuickBooks Online | Reports and mobile app loading slowly | Fast monthly close |
| Limited reporting | QuickBooks Online | Limited report flexibility | The close package is the report |
| High cost | QuickBooks Online | Subscription, storage and extra charges | One clear monthly fee |
| Weak support | QuickBooks Online | Delayed resolution, poor communication | Human review behind the worker |
| Incomplete categorisation | QuickBooks Online | Mobile categorisation limitations | Ask when uncertain |

**Xero:** grouped from selected G2 review excerpts pasted by the founder on 20 Dec 2026 (https://www.g2.com/products/xero/reviews). Same limit: the page refuses an automated read, the excerpts are not independently verified, and they are not a representative sample. No reviewer's name is copied.

| Grouped complaint | Competitor | Evidence from reviews | What it suggests for us |
| --- | --- | --- | --- |
| Difficult onboarding | Xero | Accounting terminology, overwhelming setup | Guided setup, plain words |
| Support delays | Xero | Hard to reach direct assistance | Human review behind the worker |
| Limited reporting | Xero | Customisation restrictions | The close package is the report |
| Search limitations | Xero | Hard to find a transaction from partial details | Search by receipt, amount, date |
| Journal workflow friction | Xero | Manual and recurring journals hard to manage | The worker drafts entries |
| Navigation complexity | Xero | Reporting options buried in menus | One monthly package, not menus |
| Bank integrations | Xero | Missing integrations for some banks | Bank statement import as fallback |

## 3. Market size (bottom-up)

The formula, with each input as an assumption to replace with a sourced number:

- **Buyers in the beachhead:** independent shops with 1-3 outlets. Verified total: **2.7 million retail shops across Pakistan** (PBS Economic Census Report, PDF page 65 / printed page 42: "7 Million ESTABLISHMENTS … 2.7 MILLION RETAIL SHOPS"; https://www.pbs.gov.pk/wp-content/uploads/2020/07/Economic_Census_Report.pdf , opened 20 Dec 2026). The report does not say how many shops have 1-3 outlets, so the beachhead subset is still **[verify]**.
- **What each spends today** on bookkeeping: a small business in Pakistan is quoted **PKR 5,000 a month** for basic bookkeeping (up to 100 transactions) and **PKR 12,000 a month** for full accounting at Jais & Co. (https://jais.pk/pricing/ , opened 20 Dec 2026), and **PKR 10,000-20,000 a month** for small-business bookkeeping or **PKR 25,000-40,000** for an established SME at Fiscorra (https://fiscorra.com/pakistan/bookkeeping/ , opened 20 Dec 2026). [B] is therefore at least PKR 5,000 a month for a business that outsources; what an owner who does it alone spends is still unknown.
- **TAM** = A (all shops) x B x 12. **SAM** = the shops we can serve (our city or region first, those with a bank account and receipts) x B x 12. **SOM** = what we can win in 3 years at our capacity (customers x our price x 12).

Worked **illustration** with made-up inputs (replace them; the arithmetic is the point):

- A = 100,000 shops, B = PKR 2,500 a month -> TAM = PKR 3 billion a year (100,000 x 2,500 x 12).
- SAM: 5% can be reached and served in year one -> 5,000 shops -> PKR 150 million a year.
- SOM at 50 customers and PKR 2,500 -> PKR 1.5 million a year.

The sceptical challenge on each input: is A a count I can defend (a register or an association), is B what they *spend*, not what they *might* spend, and does the SOM fit my capacity (one founder's review hours per customer per month)?

With the verified figures, a **ceiling** only: 2.7 million shops x PKR 5,000 a month x 12 = **PKR 162 billion a year**, if every retail shop in Pakistan outsourced at the lowest quoted fee. It is not a forecast: the share that pays anything today is unknown.

## 4. Who decides

Hypothesis, to test in interviews: the **owner-manager signs** (the budget holder), the **bookkeeper or accountant influences** and may block (they hold the books), and a **spouse or business partner can block** a subscription. For the pilot, the sponsor must be the person who signs.

## 5. Three trends

| Trend | Kind | Effect | Why | Source |
| --- | --- | --- | --- | --- |
| Regulatory push: FBR digital invoicing | Regulatory | **Tailwind** | Electronic invoicing is mandatory for registered persons under sales tax (S.R.O. 709, 22 Apr 2025; integration from 1 Jun 2025 for corporate and 1 Jul 2025 for non-corporate registered persons), so records become digital. Whether it reaches a small shop depends on registration and FBR notifications. | https://www.fbr.gov.pk/faqs/173967/173969 (opened 20 Dec 2026) |
| AI adoption with a trust gap | Technological | **Tailwind, with a trust limit** | In a survey of 1,446 senior finance and accounting people, 88% expect AI to be the most transformative trend in the next 12-24 months, but only 8% say their organisation is very well prepared. Owners may try AI; money work still needs a human sign-off. | https://www.aicpa-cima.com/news/article/ai-transformation-opens-door-for-finance-professionals-to-build-future-ready (17 Dec 2025, opened 20 Dec 2026) |
| Smartphone access, cash-heavy behaviour | About the people we serve | **Headwind for automatic bank data; tailwind for a simple mobile workflow** | In Punjab research with 1,192 merchants, about 90% have a smartphone and 70% internet, yet in 2024 only 4.3% of individuals paid a merchant digitally and cash still dominates (fraud and reliability fears). Owners can use a mobile tool, but most sales data starts as cash and paper. | https://poverty-action.org/why-pakistans-shopkeepers-and-customers-keep-choosing-cash-over-digital-payments (29 Apr 2026, opened 20 Dec 2026) |

## 6. The road to scale

**The founder's inputs (20 Dec 2026):** target valuation **$1,000,000**; revenue multiple **5x** (an assumption, not a market benchmark: multiples move with growth, margins, retention and the market of the day). Why 5x: the founder's words: "a reasonable planning assumption for a growing SaaS business, though the actual multiple depends on growth, profitability, retention and market conditions." The founder's guess whether the market can carry it: [founder to write].

**The arithmetic on those inputs:**

1. Yearly revenue needed: 1,000,000 / 5 = **$200,000**.
2. Monthly revenue: 200,000 / 12 = **$16,667**.
3. At PKR 2,500 a shop a month (about $9 at an assumed rate of about 278 PKR/USD [verify]), customers needed: 16,667 / 9 = **about 1,852 shops**.
4. Share of the beachhead: the number of shops with 1-3 outlets is unknown, so the share cannot be stated yet. For scale only: at 27,000 shops (1% of the verified 2.7M) it would be **6.9%**; at 5,000 it would be **37%**.

**The sceptical investor's case against:**

- 1,852 customers, each needing a monthly review, is a lot for one founder at about 10 hours a week; capacity, not demand, may be the limit.
- The verified market fee for the same work is PKR 5,000-40,000 a month; at PKR 2,500 the price may not cover the review hours, so the multiple could be built on revenue that never earns a margin.
- Owners may not share their books (the founder's own most-feared assumption), which caps growth whatever the market size.
- QuickBooks and Xero bundle the software, and local firms sell the human review at PKR 5,000-12,000; the middle may be squeezed from both sides.

**The founder's verdict (20 Dec 2026): a strong profitable company in a smaller market.** A profitable company is possible, but the $1M target needs more than one market or a higher price than PKR 2,500.

The earlier illustration is superseded by the inputs above: $10M at 5x needed ~18,500 customers, 370% of a 5,000-shop SAM. If one market cannot carry the target, the expansion path is:

- Retail shops with more outlets (same buyer, bigger job).
- The same close for restaurants, clinics and small firms (same job, new buyers).
- The bookkeeper as the customer, serving many shops (same job, one buyer for many).

Each must be sized bottom-up like section 3 before it is claimed.

## What would change this document

- Real customer evidence (step 12) on what owners spend and who pays.
- **Opened, checked links replacing every [verify].** Still open (24 Dec 2026 review): four substantive `[verify]` placeholders remain in this document (bank add-ons, acquirers, beachhead subset, PKR/USD), and the QuickBooks/Xero G2 complaint excerpts were never opened (HTTP 403) - they need verifying or removing.
- The competitor map changing: an incumbent opening writes in its API, or a free tool from a trusted brand.
