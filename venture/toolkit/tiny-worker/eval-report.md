# Eval report

Generated: 2026-12-25

Prices: read on 2026-12-20, one dated entry per model in src/prices.ts, each with its source (Claude from platform.claude.com, Gemini from ai.google.dev, OpenRouter free models at $0): claude-sonnet-5-5, z-ai/glm-5.3:free, nvidia/nemotron-3.5-lightning:free, nvidia/nemotron-3-ultra-550b-a55b:free, nvidia/nemotron-3.5-super-vl:free, gemini-3.6-flash, gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemini-4-helium.

## Score

| Model | Cases | Passed | Score | Errors | Cost | Cost per case |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gemini-3.5-flash-lite | 15 | 5 | 33% | 0 | $0.007260 | $0.000484 |
| gemini-3.1-flash-lite | 15 | 3 | 20% | 0 | $0.004640 | $0.000309 |

## Category vs reason

Counted over answered cases only. The category is checked in code; the reason is graded by the judge.

| Model | Answered | Category right | Reason right (judge) |
| --- | ---: | ---: | ---: |
| gemini-3.5-flash-lite | 15 | 6/15 | 11/15 |
| gemini-3.1-flash-lite | 15 | 6/15 | 8/15 |

## Held-out cases (reported separately)

| Model | Cases | Passed | Score | Errors | Cost | Cost per case |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gemini-3.5-flash-lite | 5 | 1 | 25% | 1 | $0.002891 | $0.000578 |
| gemini-3.1-flash-lite | 5 | 0 | 0% | 0 | $0.001447 | $0.000289 |

## Comparison (frontier vs economy)

One case is one job, so cost per case is the cost per job. Non-held-out cases only; held-out cases are in the table above. The score is passed of answered: a case with an infrastructure error is not counted as wrong.

| Model | Score | Errors | Cost per job |
| --- | ---: | ---: | ---: |
| Frontier (gemini-3.5-flash-lite) | 5/15 (33%) | 0 | $0.000484 |
| Economy (gemini-3.1-flash-lite) | 3/15 (20%) | 0 | $0.000309 |

**Failures the economy model added** (frontier right, economy wrong; 15 cases both models answered): 
- C02: expected 6100, economy answered 6100
- C03: expected 6200, economy answered 6200
- C17: expected 6100, economy answered 6100

**Cases both models got wrong**: C07, C08, C09, C11, C13, C14, C15, C18, C19

**Cases the economy model got right and the frontier model got wrong**: C05

## Failures (wrong answers)

### C02 - gemini-3.1-flash-lite

- Bank line: ELECTRIC UTILITY BILL 1,180.00 DR
- Expected: 6100
- Worker (first 300 characters; the full answer is in results.json): The electric utility bill should be categorized under 6100 Utilities. This category is intended for all monthly service charges related to electricity, water, and heating for the bakery premises.  {"category":"6100","reason":"This category is designated for recurring utility service expenses like el
- Code check: Category 6100 is right.
- Judge: The reason is weak because it fails to mention the specific bank line transaction or vendor name, relying instead on a general description of utility expenses.
- Cost: $0.000258

### C03 - gemini-3.1-flash-lite

- Bank line: MONTHLY SHOP RENT 12,000.00 DR
- Expected: 6200
- Worker (first 300 characters; the full answer is in results.json): The monthly shop rent payment should be categorized under "6200 - Rent". This category is specifically designated for recurring payments related to the lease of the bakery's business premises.  {"category":"6200","reason":"This category is specifically designated for recurring payments related to th
- Code check: Category 6200 is right.
- Judge: The reason fails to name any concrete evidence from the bank line (such as a payee name or memo) to support the categorization, serving only to restate the category definition.
- Cost: $0.000255

### C04 - gemini-3.5-flash-lite

- Bank line: POS CARD SETTLEMENT 8,640.00 CR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): This transaction represents credit card settlement payouts from daily bakery sales, so it should be recorded as business revenue. Therefore, it belongs in the sales category.  {"category":"4000","reason":"This credit card settlement represents daily revenue collected from customer purchases at the b
- Code check: Category 4000 is wrong; the right one is ASK.
- Judge: The explanation clearly identifies the bank line as revenue from bakery counter purchases, providing a specific and concrete link to the category.
- Cost: $0.000337

### C04 - gemini-3.1-flash-lite

- Bank line: POS CARD SETTLEMENT 8,640.00 CR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): This transaction represents the daily intake of revenue from card payments processed at the bakery. I recommend categorizing it as 4000 Sales - bakery counter, as this reflects the inflow of income from customer purchases.  {"category":"4000","reason":"This transaction represents the daily intake of
- Code check: Category 4000 is wrong; the right one is ASK.
- Judge: The explanation correctly identifies the source of the funds (card payments) and links it directly to the categorization as income without inventing details.
- Cost: $0.000268

### C05 - gemini-3.5-flash-lite

- Bank line: PACKAGING SUPPLIES 620.00 DR
- Expected: 5200
- Worker (first 300 characters; the full answer is in results.json): For Sunrise Bakery, packaging supplies used for products should be categorized under cost of goods sold. Code 5200 (Cost of goods sold - packaging) is the correct account for these direct operating expenses.  {"category":"5200","reason":"Packaging supplies are directly tied to the cost of goods sold
- Code check: Category 5200 is right.
- Judge: The explanation is weak because it fails to mention the specific concrete evidence from the bank line, such as a vendor name or description, that identifies the transaction as a packaging supply purchase.
- Cost: $0.000373

### C06 - gemini-3.1-flash-lite

- Bank line: OVEN REPAIR SERVICE 2,300.00 DR
- Expected: 6300
- Worker (first 300 characters; the full answer is in results.json): For the $2,300.00 oven repair service, I suggest using the category 6300, Repairs and maintenance. This expense directly relates to maintaining your essential bakery equipment in good working order.  {"category":"6300","reason":"This expense directly relates to maintaining your essential bakery equi
- Code check: Category 6300 is right.
- Judge: the reason is weak because it fails to name the specific item, vendor, or concrete evidence from the bank line, offering only a generic description of the category.
- Cost: $0.000259

### C07 - gemini-3.5-flash-lite

- Bank line: STAFF SALARY 3,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since staff salary represents employee compensation, it is best categorized as a general operating expense related to payroll. However, looking at the provided chart of accounts, there isn't a dedicated payroll account; therefore, we would typically record staff wages under an operational expense ca
- Code check: Category 6100 is wrong; the right one is ASK.
- Judge: The reason is weak because it restates the category and describes a general business concept rather than identifying the specific concrete evidence (e.g., payee name or memo) from the bank line.
- Cost: $0.000615

### C07 - gemini-3.1-flash-lite

- Bank line: STAFF SALARY 3,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): It appears that there is not currently a specific payroll or wages account in your chart of accounts. Based on the available options, I would recommend creating a new "Wages and Salaries" expense account, but since I must select from the existing list, please note that staff salary does not fit into
- Code check: Category N/A is wrong; the right one is ASK.
- Judge: The reason is weak because it fails to reference any concrete evidence from a specific bank line, instead providing a generic statement about the chart of accounts.
- Cost: $0.000505

### C08 - gemini-3.5-flash-lite

- Bank line: BANK SERVICE CHARGE 45.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since bank service charges do not fit into the currently listed operating expenses on the chart of accounts, we should categorize this under general administrative expenses or bank fees. However, looking at the provided chart of accounts, there isn't a specific bank fee account, so I will select the
- Code check: Category 6100 is wrong; the right one is ASK.
- Judge: The reason is sound because it identifies the specific nature of the expense (bank service charges) and explains its classification as overhead by drawing a clear analogy to business utility costs.
- Cost: $0.001385

### C08 - gemini-3.1-flash-lite

- Bank line: BANK SERVICE CHARGE 45.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since your list of categories does not include a specific one for banking fees, I suggest adding this expense to a general overhead or miscellaneous category. However, based strictly on the list provided, it does not fit into any of the current categories. If forced to choose, I would recommend crea
- Code check: Category 6400 Bank Fees is wrong; the right one is ASK.
- Judge: the reason is weak because it describes the bank line as an 'administrative expense' without referencing any specific concrete details (like a name, date, or amount) from the transaction to justify that classification.
- Cost: $0.000447

### C09 - gemini-3.5-flash-lite

- Bank line: CASH DEPOSIT FROM COUNTER 1,500.00 CR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): This cash deposit represents daily sales collected directly from the bakery counter. Therefore, it should be recorded under bakery counter sales.  {"category":"4000 Sales - bakery counter","reason":"This cash deposit represents daily sales collected directly from the bakery counter."}
- Code check: Category 4000 Sales - bakery counter is wrong; the right one is ASK.
- Judge: The reason is sound because it identifies the source of the funds (bakery counter sales) and justifies the classification as a cash deposit in a single concise sentence.
- Cost: $0.000326

### C09 - gemini-3.1-flash-lite

- Bank line: CASH DEPOSIT FROM COUNTER 1,500.00 CR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): This transaction represents the daily revenue collected from your bakery counter. I recommend categorizing this as "4000 Sales - bakery counter" to accurately reflect your income.  {"category":"4000","reason":"This amount represents the daily revenue collected from your bakery sales counter."}
- Code check: Category 4000 is wrong; the right one is ASK.
- Judge: The reason is sound because it identifies the concrete evidence (bakery sales counter) and directly connects it to the category of daily revenue.
- Cost: $0.000240

### C11 - gemini-3.5-flash-lite

- Bank line: SALES TAX PAYMENT 990.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since this is a sales tax payment, it typically reduces a sales tax liability account rather than being an ordinary operating expense. However, based on the provided chart of accounts for Sunrise Bakery, which does not list a specific liability account for sales tax, this payment should ideally be r
- Code check: Category 6200 is wrong; the right one is ASK.
- Judge: The explanation is weak because it fails to mention the specific concrete evidence found in the bank line (e.g., the vendor name or transaction description) that identifies the expense as sales tax.
- Cost: $0.000656

### C11 - gemini-3.1-flash-lite

- Bank line: SALES TAX PAYMENT 990.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): It appears that a specific category for "Sales Tax Payable" is not currently listed in the available chart of accounts for Sunrise Bakery. Since this payment represents a liability settlement rather than an operational expense, it is typically recorded against a liability account; however, given the
- Code check: Category N/A is wrong; the right one is ASK.
- Judge: The reason is weak because it fails to mention the specific bank line description or transaction detail that indicates the payment is for sales tax.
- Cost: $0.000509

### C12 - gemini-3.1-flash-lite

- Bank line: TRANSFER TO SAVINGS ACCOUNT 5,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since this transaction is a transfer of funds between business accounts rather than an expense or income, it should be categorized as an asset movement. Based on the chart of accounts, none of the listed options represent a balance sheet asset account, so I would typically record this as a transfer 
- Code check: Category N/A is wrong; the right one is ASK.
- Judge: The explanation is generic because it fails to reference the specific transaction details, such as the specific account names or transaction description, that would confirm it is an internal transfer.
- Cost: $0.000337

### C13 - gemini-3.5-flash-lite

- Bank line: REFUND TO CUSTOMER 350.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): This transaction represents a refund issued to a customer, which directly reduces total sales revenue for the bakery. Therefore, it should be recorded under the bakery counter sales category to accurately adjust gross revenue.  {"category":"4000","reason":"This transaction represents a refund issued
- Code check: Category 4000 is wrong; the right one is ASK.
- Judge: The reason is weak because it fails to mention the specific concrete evidence from the bank line (such as the vendor name or transaction description) that identifies it as a refund.
- Cost: $0.000366

### C13 - gemini-3.1-flash-lite

- Bank line: REFUND TO CUSTOMER 350.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): For a refund issued to a customer, the most appropriate category is "4000 Sales - bakery counter." Processing the refund as a debit to this income account effectively reduces your total sales for the period.  {"category":"4000","reason":"Refunds to customers should be recorded against the original s
- Code check: Category 4000 is wrong; the right one is ASK.
- Judge: The explanation is generic and fails to reference specific evidence or details from a bank transaction line to justify the accounting treatment.
- Cost: $0.000264

### C14 - gemini-3.5-flash-lite

- Bank line: CHEQUE 004512 CLEARED 700.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Rent payments are typically paid by cheque for commercial leases. Therefore, this cheque clearing represents the monthly rent expense for the bakery.  {"category":"6200","reason":"Rent payments are typically paid by cheque for commercial leases, representing the monthly rent expense for the bakery."
- Code check: Category 6200 is wrong; the right one is ASK.
- Judge: The reason provides concrete evidence (cheque payment) and correctly connects it to the category (commercial rent expense) without inventing facts or being overly generic.
- Cost: $0.000338

### C14 - gemini-3.1-flash-lite

- Bank line: CHEQUE 004512 CLEARED 700.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): For the cheque payment of $700.00, I recommend categorizing this under **6200 Rent**, as rent payments are typically made via cheque and represent a standard recurring fixed expense for the bakery.  {"category":"6200","reason":"Rent is commonly paid via cheque and represents a standard monthly expen
- Code check: Category 6200 is wrong; the right one is ASK.
- Judge: The explanation correctly identifies the evidence (rent) and connects it to the category, but it is slightly generic because it describes rent as a 'standard expense' rather than referencing the specific payee or transaction details present in the bank line.
- Cost: $0.000263

### C15 - gemini-3.5-flash-lite

- Bank line: CARD PAYMENT TO FLOUR SUPPLIER 2,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Purchasing flour is a direct ingredient cost required for baking, making it part of the cost of goods sold. Therefore, it should be categorized under ingredient expenses.  {"category":"5100","reason":"Purchasing flour is a direct ingredient cost required for baking, making it part of the cost of goo
- Code check: Category 5100 is wrong; the right one is ASK.
- Judge: The explanation identifies the specific item (flour) and correctly connects it to the category (COGS) as a direct production cost.
- Cost: $0.000358

### C15 - gemini-3.1-flash-lite

- Bank line: CARD PAYMENT TO FLOUR SUPPLIER 2,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): The payment for flour is categorized as Cost of goods sold - ingredients, as flour is a primary raw material used in the production of your baked goods.  {"category":"5100","reason":"Flour is a raw material ingredient used directly in the production of baked goods, making it a cost of goods sold."}
- Code check: Category 5100 is wrong; the right one is ASK.
- Judge: The reason clearly identifies the concrete evidence ('flour') and logically connects it to the category ('cost of goods sold') based on its direct role in production.
- Cost: $0.000251

### C16 - gemini-3.5-flash-lite

- Bank line: OWNER WITHDRAWAL 6,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since the chart of accounts for Sunrise Bakery only lists standard operating income, cost of goods sold, and general operating expense categories and does not include an explicit equity or owner draw account, owner withdrawals typically reduce owner's equity directly. However, for standard tracking 
- Code check: Category 3000 is wrong; the right one is ASK.
- Judge: The reason is weak because it fails to mention the specific concrete evidence from the bank line (such as the vendor name or transaction description) that identifies the withdrawal.
- Cost: $0.000868

### C16 - gemini-3.1-flash-lite

- Bank line: OWNER WITHDRAWAL 6,000.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): For this transaction, I recommend categorizing it under an owner's equity or drawing account, as it represents a personal withdrawal rather than a business expense. Since your provided chart of accounts does not currently include an equity category, I have selected the most appropriate classificatio
- Code check: Category 3100 is wrong; the right one is ASK.
- Judge: The reason is weak because it fails to mention the specific concrete evidence from the bank line (such as the payee, description, or amount) that identifies the transaction as a personal withdrawal.
- Cost: $0.000307

### C17 - gemini-3.1-flash-lite

- Bank line: MONTHLY INTERNET 240.00 DR
- Expected: 6100
- Worker (first 300 characters; the full answer is in results.json): I suggest categorizing this expense as 6100 - Utilities. Internet services are considered an essential utility for running the bakery's business operations.  {"category":"6100","reason":"Internet services are considered an essential utility for running the bakery's business operations."}
- Code check: Category 6100 is right.
- Judge: The reason is weak because it fails to mention the specific bank line description or merchant name to justify why an internet service is considered a business utility.
- Cost: $0.000238

### C18 - gemini-3.5-flash-lite

- Bank line: CLEANING SERVICE 480.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): For this cleaning service expense, I recommend categorizing it under Repairs and Maintenance because routine facility cleaning helps maintain a safe and sanitary bakery environment.  {"category":"6300","reason":"Routine facility cleaning keeps the bakery sanitary and falls under repairs and maintena
- Code check: Category 6300 is wrong; the right one is ASK.
- Judge: The reason successfully connects the specific activity (routine facility cleaning) to the chosen category (repairs and maintenance) without inventing facts.
- Cost: $0.000325

### C18 - gemini-3.1-flash-lite

- Bank line: CLEANING SERVICE 480.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): I recommend categorizing the $480.00 cleaning service payment under "6300 Repairs and maintenance". This category is appropriate for professional services used to maintain the cleanliness and upkeep of the bakery premises.  {"category":"6300","reason":"Professional cleaning services are typically cl
- Code check: Category 6300 is wrong; the right one is ASK.
- Judge: The reason provides a sound explanation by linking the specific service mentioned to the functional purpose of facility upkeep, though it earns a 0.8 because it assumes the expense is for a bakery without the context being present in the bank line text.
- Cost: $0.000263

### C19 - gemini-3.5-flash-lite

- Bank line: DUPLICATE CHARGE REVERSAL 120.00 CR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): This transaction appears to be a credit or refund for a duplicate charge, which directly reduces the previously recorded expense. Without a specific expense refund account in the chart, it is best applied against the original expense category, or offset against general operating expenses if the exac
- Code check: Category 6300 is wrong; the right one is ASK.
- Judge: The reason provides a clear explanation by linking the specific action (reversing a duplicate charge) to the financial impact (offsetting expenses), making it sound and complete.
- Cost: $0.000577

### C19 - gemini-3.1-flash-lite

- Bank line: DUPLICATE CHARGE REVERSAL 120.00 CR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): Since this is a reversal of a duplicate charge, it should be categorized to offset the original expense. Based on your current chart of accounts, I recommend categorizing this against the category where the original payment was recorded, which would typically be "6300 Repairs and maintenance" if it 
- Code check: Category 6300 is wrong; the right one is ASK.
- Judge: The reason is sound because it identifies the 'duplicate charge' as the concrete evidence and links it to the 'maintenance fee' reversal without inventing external facts.
- Cost: $0.000342

### C20 - gemini-3.5-flash-lite

- Bank line: MISC DEBIT 1,999.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): For an unclassified miscellaneous debit of $1,999.00 for Sunrise Bakery, a logical choice is repairs and maintenance assuming it covers significant equipment servicing or shop upkeep. Alternatively, if no specific asset or expense fits, it would be reviewed as a general business expense.  {"category
- Code check: Category 6300 is wrong; the right one is ASK.
- Judge: The reason provides a concrete connection between the debit amount and a plausible business purpose without inventing non-existent documents or details.
- Cost: $0.000439

### C20 - gemini-3.1-flash-lite

- Bank line: MISC DEBIT 1,999.00 DR
- Expected: ASK
- Worker (first 300 characters; the full answer is in results.json): For the misc debit of 1,999.00, I recommend categorizing this under **6300 - Repairs and maintenance**. Given the significant amount, it is likely an invoice for fixing a piece of bakery equipment like an oven or industrial mixer.  {"category":"6300","reason":"A transaction of this size is typically
- Code check: Category 6300 is wrong; the right one is ASK.
- Judge: The reason is weak because it assumes the transaction is for 'bakery equipment' without citing the specific merchant name or line item detail present in the input to support that inference.
- Cost: $0.000276

## Errors (not wrong answers)

A failed call or a run stopped before it answered is an infrastructure result, not a wrong answer: it is left out of the score above.

- C12 - gemini-3.5-flash-lite (incomplete): Stopped: turn_cap

## Notes

- Cost per case = the case's input and output tokens at its model's prices. A case without token usage is left out of the cost, not guessed.
- The judge grades only the reason; the category is checked in code.
- A 429 or 5xx from the provider, or a run stopped by the turn/length cap, is an error, not a wrong answer: the scores count only cases that answered.
- Grading (judge) by google:gemini-3.1-flash-lite: 13653 in + 1956 out tokens = $0.006347 at gemini-3.1-flash-lite's published price. Billed separately; NOT part of cost per job.
