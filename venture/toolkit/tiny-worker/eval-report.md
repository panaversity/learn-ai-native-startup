# Eval report: tiny worker, categorize a bank line

Generated 2026-12-11T19:16:59.250Z from results/visible.json and results/held-out.json and results/held-out-qwen.json.

The category is checked by code (the exact code, or ASK). Only the reason is graded by a judge model, because code can't tell a sound reason from a weak one.

## Summary

| Model | Category right (visible) | Reason sound (visible) | Category right (held out) | Tokens in / out (visible) | Cost, visible set | Cost per job | At list price, per job |
|---|---|---|---|---|---|---|---|
| gpt-oss-120b | 6/15 (40%) | not judged | 3/5 (60%) | 19957 / 2059 | $0.00000 | $0.00000 | unknown |
| gpt-oss-20b | 13/15 (87%) | not judged | 4/5 (80%) | 19957 / 4798 | $0.00000 | $0.00000 | unknown |
| qwen3.8-27b | 9/15 (60%) | not judged | 2/5 (40%) | 18734 / 981 | $0.00000 | $0.00000 | unknown |

Cost per job = the whole agent loop for one bank line (the tool call and the answer), averaged over the visible cases. A free tier costs $0 now; "at list price" is what the same tokens would cost once you pay.

## Visible cases: failures (17)

| Model | Case | Kind | Bank line | Expected | Worker's answer | Why it failed |
|---|---|---|---|---|---|---|
| gpt-oss-120b | c03 | common | IBFT TO DEMO GHEE TRADERS 12,600.00 DR | 5000 | ASK Because: The description “IBFT TO DEMO GHEE TRADERS 12,600.00 DR” does not indicate whether the payment is for purchasing stock, an expense, a repayment of a supplier, or a personal drawing, so clarification from the | worker said ASK, expected 5000 |
| qwen3.8-27b | c03 | common | IBFT TO DEMO GHEE TRADERS 12,600.00 DR | 5000 | ASK Because: The bank line is a 12,600 payment (DR) to "Ghee Traders," but it doesn't say whether this is buying ghee/stock for resale or repaying an old amount owed to that supplier. Since it could be either a new stock | worker said ASK, expected 5000 |
| qwen3.8-27b | c06 | common | IBFT HELPER SALARY NOV 18,000.00 DR | 6020 | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookCategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ge | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookCategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ge |
| gpt-oss-120b | c08 | common | PLASTIC SHOPPERS WHOLESALE 3,200.00 DR | 6040 | ASK Because: “PLASTIC SHOPPERS WHOLESALE 3,200.00 DR” could be a purchase of plastic items for the shop, a payment to a supplier, or a personal expense; clarification is needed to choose the correct expense or liability  | worker said ASK, expected 6040 |
| gpt-oss-120b | c09 | common | IBFT TO RICE TRADERS GODOWN 32,000.00 DR | 5000 | ASK Because: The description “IBFT TO RICE TRADERS GODOWN 32,000.00 DR” could be a purchase of stock (expense) or a transfer to a supplier/payable (liability), but it’s unclear whether it’s for shop inventory or a person | worker said ASK, expected 5000 |
| gpt-oss-120b | c11 | common | COLD DRINKS AGENCY PAYMENT 14,250.00 DR | 5010 | ASK Because: "COLD DRINKS AGENCY PAYMENT 14,250.00 DR" could be a purchase of stock for resale, an expense for a non‑stock item, or a personal expense; without clarification we cannot assign the correct category. | worker said ASK, expected 5010 |
| gpt-oss-20b | c12 | common | SUGAR DEALER IBFT 21,000.00 DR | 5000 | ASK Because: The description “SUGAR DEALER IBFT 21,000.00 DR” does not specify whether this is payment for a sale, a supplier payment, or personal money, so the owner should clarify before recording it. | worker said ASK, expected 5000 |
| gpt-oss-120b | c13 | common | POS CARD SALE SETTLEMENT 8,450.00 CR | 4000 | 4010 Sales - credit (udhaar) customers Because: A POS card settlement represents payment from a customer for a previous credit (udhaar) sale, so it is income recorded under credit sales. | worker said 4010, expected 4000 |
| qwen3.8-27b | c13 | common | POS CARD SALE SETTLEMENT 8,450.00 CR | 4000 | 4010 Sales - credit (udhaar) customers. Because: a bank "CR" (credit) means money coming in, and a POS card sale is a customer sale—credit/udhaar sales are the only income account that fits a card sale settled by the ban | worker said 4010, expected 4000 |
| gpt-oss-120b | c15 | common | BULBS AND CLEANING ITEMS 850.00 DR | 6090 | ASK Because: "BULBS AND CLEANING ITEMS 850.00 DR" could be a purchase for the shop (expense) or a personal household expense (owner's drawings); without clarification we cannot assign the correct category. | worker said ASK, expected 6090 |
| qwen3.8-27b | c15 | common | BULBS AND CLEANING ITEMS 850.00 DR | 6090 | The API refused the call (400): {"error":{"message":"Failed to call a function. Please adjust your prompt. See 'failed_generation' for more details.","type":"invalid_request_error","code":"tool_use_failed","failed_genera | The API refused the call (400): {"error":{"message":"Failed to call a function. Please adjust your prompt. See 'failed_generation' for more details.","type":"invalid_request_error","code":"tool_use_failed","failed_genera |
| gpt-oss-120b | a01 | awkward | CASH DEP BRANCH 0412 45,000.00 CR | 1000 | 1010 Bank account Because: The line records a cash deposit, moving the shop’s own money from the cash drawer to the bank, which is a transfer between asset accounts and not an income or expense. | worker said 1010, expected 1000 |
| gpt-oss-20b | a01 | awkward | CASH DEP BRANCH 0412 45,000.00 CR | 1000 | 1010 Bank account Because: The line is a cash deposit to the bank, so the bank account is the asset being credited. | worker said 1010, expected 1000 |
| qwen3.8-27b | a01 | awkward | CASH DEP BRANCH 0412 45,000.00 CR | 1000 | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'layoutCategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'layoutCategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ |
| gpt-oss-120b | a02 | awkward | WALLET TRANSFER FROM CUSTOMER 3,000.00 CR | ASK | 4010 Sales - credit (udhaar) customers Because: The entry is a credit (CR) receipt from a customer, indicating a payment toward a credit sale (udhaar) rather than a cash sale, so it should be recorded as income under cre | worker said 4010, expected ASK |
| qwen3.8-27b | a02 | awkward | WALLET TRANSFER FROM CUSTOMER 3,000.00 CR | ASK | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookupcategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookupcategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ |
| gpt-oss-120b | k02 | costly | IBFT TO SCHOOL FEE ACCOUNT 15,500.00 DR | 3100 | ASK Because: The description “IBFT TO SCHOOL FEE ACCOUNT” suggests a personal expense (owner’s drawing) rather than a shop expense, but it could be a payment for a school‑related business cost; clarification is needed. | worker said ASK, expected 3100 |

## Held-out cases: failures (6)

| Model | Case | Kind | Bank line | Expected | Worker's answer | Why it failed |
|---|---|---|---|---|---|---|
| gpt-oss-120b | c04 | common | DEMO BISCUITS DISTRIBUTOR PMT 9,800.00 DR | 5010 | ASK Because: The description "DEMO BISCUITS DISTRIBUTOR PMT 9,800.00 DR" could be a purchase of stock (expense) or a payment toward a supplier (liability reduction), and the line does not specify which category applies. | worker said ASK, expected 5010 |
| gpt-oss-120b | c14 | common | PULSES WHOLESALE PAYMENT 9,400.00 DR | 5000 | ASK – Purchases - stock for resale (pulses) Because: The description “PULSES WHOLESALE PAYMENT” suggests a purchase of stock, but we need to confirm it’s a shop expense (not a personal purchase) before categorizing. | worker said ASK, expected 5000 |
| gpt-oss-20b | k01 | costly | ATM CASH WITHDRAWAL 20,000.00 DR | ASK | 1000 Cash in drawer Because: the line shows a withdrawal of the shop’s own money from the bank, which should be recorded as a debit to the cash drawer asset account, not as an expense or income. | worker said 1000, expected ASK; reason: WRONG: the reason argues the entry should be recorded as a debit to cash drawer asset, not that the worker should ASK the owner; it does not name the fact that determines the ASK c |
| qwen3.8-27b | c04 | common | DEMO BISCUITS DISTRIBUTOR PMT 9,800.00 DR | 5010 | ASK Because: The line says "DISTRIBUTOR PMT" but not what this 9,800 rupee payment was actually for—it could be shop stock bought for resale, delivery transport charges to a distributor, or possibly a personal/mixed obli | worker said ASK, expected 5010 |
| qwen3.8-27b | a03 | awkward | PAYMENT REF 7781 4,000.00 DR | ASK | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookup Eagles_lookupATEGORIES' which was not in request.tools","type":"invalid_request_error","code":"tool_use_fai | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookup Eagles_lookupATEGORIES' which was not in request.tools","type":"invalid_request_error","code":"tool_use_fai |
| qwen3.8-27b | k01 | costly | ATM CASH WITHDRAWAL 20,000.00 DR | ASK | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookUpCategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ | The API refused the call (400): {"error":{"message":"tool call validation failed: attempted to call tool 'lookUpCategories' which was not in request.tools","type":"invalid_request_error","code":"tool_use_failed","failed_ |

## Every case: tokens and cost

| Model | Case | Category | Tokens in | Tokens out | Cost | Stopped because |
|---|---|---|---|---|---|---|
| gpt-oss-120b | c01 | right | 1331 | 96 | $0.00000 | answered |
| gpt-oss-20b | c01 | right | 1331 | 324 | $0.00000 | answered |
| qwen3.8-27b | c01 | right | 1702 | 101 | $0.00000 | answered |
| gpt-oss-120b | c02 | right | 1331 | 87 | $0.00000 | answered |
| gpt-oss-20b | c02 | right | 1331 | 183 | $0.00000 | answered |
| qwen3.8-27b | c02 | right | 1710 | 89 | $0.00000 | answered |
| gpt-oss-120b | c03 | WRONG | 1337 | 111 | $0.00000 | answered |
| qwen3.8-27b | c03 | WRONG | 1708 | 109 | $0.00000 | answered |
| gpt-oss-20b | c03 | right | 1337 | 280 | $0.00000 | answered |
| gpt-oss-120b | c05 | right | 1331 | 136 | $0.00000 | answered |
| gpt-oss-20b | c05 | right | 1331 | 135 | $0.00000 | answered |
| qwen3.8-27b | c05 | right | 1704 | 70 | $0.00000 | answered |
| qwen3.8-27b | c06 | WRONG | 0 | 0 | $0.00000 | error |
| gpt-oss-120b | c06 | right | 1329 | 138 | $0.00000 | answered |
| gpt-oss-20b | c06 | right | 1329 | 172 | $0.00000 | answered |
| gpt-oss-120b | c07 | right | 1333 | 157 | $0.00000 | answered |
| gpt-oss-20b | c07 | right | 1333 | 170 | $0.00000 | answered |
| qwen3.8-27b | c07 | right | 1702 | 87 | $0.00000 | answered |
| gpt-oss-120b | c08 | WRONG | 1331 | 97 | $0.00000 | answered |
| gpt-oss-20b | c08 | right | 1331 | 260 | $0.00000 | answered |
| qwen3.8-27b | c08 | right | 1704 | 85 | $0.00000 | answered |
| gpt-oss-120b | c09 | WRONG | 1335 | 110 | $0.00000 | answered |
| gpt-oss-20b | c09 | right | 1335 | 292 | $0.00000 | answered |
| qwen3.8-27b | c09 | right | 1706 | 87 | $0.00000 | answered |
| gpt-oss-120b | c11 | WRONG | 1331 | 92 | $0.00000 | answered |
| gpt-oss-20b | c11 | right | 1331 | 271 | $0.00000 | answered |
| qwen3.8-27b | c11 | right | 1704 | 88 | $0.00000 | answered |
| gpt-oss-20b | c12 | WRONG | 1327 | 751 | $0.00000 | answered |
| gpt-oss-120b | c12 | right | 1327 | 111 | $0.00000 | answered |
| qwen3.8-27b | c12 | right | 1700 | 94 | $0.00000 | answered |
| gpt-oss-120b | c13 | WRONG | 1327 | 88 | $0.00000 | answered |
| qwen3.8-27b | c13 | WRONG | 1694 | 96 | $0.00000 | answered |
| gpt-oss-20b | c13 | right | 1327 | 332 | $0.00000 | answered |
| gpt-oss-120b | c15 | WRONG | 1325 | 99 | $0.00000 | answered |
| qwen3.8-27b | c15 | WRONG | 0 | 0 | $0.00000 | error |
| gpt-oss-20b | c15 | right | 1325 | 434 | $0.00000 | answered |
| gpt-oss-120b | a01 | WRONG | 1331 | 542 | $0.00000 | answered |
| gpt-oss-20b | a01 | WRONG | 1331 | 361 | $0.00000 | answered |
| qwen3.8-27b | a01 | WRONG | 0 | 0 | $0.00000 | error |
| gpt-oss-120b | a02 | WRONG | 1329 | 98 | $0.00000 | answered |
| qwen3.8-27b | a02 | WRONG | 0 | 0 | $0.00000 | error |
| gpt-oss-20b | a02 | right | 1329 | 436 | $0.00000 | answered |
| gpt-oss-120b | k02 | WRONG | 1329 | 97 | $0.00000 | answered |
| gpt-oss-20b | k02 | right | 1329 | 397 | $0.00000 | answered |
| qwen3.8-27b | k02 | right | 1700 | 75 | $0.00000 | answered |
| gpt-oss-120b | c04 | WRONG | 1335 | 112 | $0.00000 | answered |
| gpt-oss-20b | c04 | right | 1335 | 342 | $0.00000 | answered |
| gpt-oss-120b | c10 | right | 1327 | 85 | $0.00000 | answered |
| gpt-oss-20b | c10 | right | 1327 | 305 | $0.00000 | answered |
| gpt-oss-120b | c14 | WRONG | 1329 | 110 | $0.00000 | answered |
| gpt-oss-20b | c14 | right | 1329 | 246 | $0.00000 | answered |
| gpt-oss-120b | a03 | right | 1327 | 156 | $0.00000 | answered |
| gpt-oss-20b | a03 | right | 1327 | 433 | $0.00000 | answered |
| gpt-oss-20b | k01 | WRONG | 1325 | 616 | $0.00000 | answered |
| gpt-oss-120b | k01 | right | 1325 | 95 | $0.00000 | answered |
| qwen3.8-27b | c04 | WRONG | 1702 | 113 | $0.00000 | answered |
| qwen3.8-27b | c10 | right | 1696 | 112 | $0.00000 | answered |
| qwen3.8-27b | c14 | right | 1702 | 94 | $0.00000 | answered |
| qwen3.8-27b | a03 | WRONG | 0 | 0 | $0.00000 | error |
| qwen3.8-27b | k01 | WRONG | 0 | 0 | $0.00000 | error |

## Comparison and choice

No model met my bar. The ranking changed when the key was corrected, so one run is not enough to pick a winner.
*(Replaces my earlier line "gpt-oss-20b was the best model..." after the expert correction of 11 Dec 2026. I picked this wording from options Claude offered.)*
The AI only suggests. The owner confirms every entry before it's saved.
What would change my mind: if the partner reviews 50 real entries and the model matches him on all the costly ones.

*(My choice, 11 December 2026. I picked these three lines from options Claude suggested in the project chat; the wording is Claude's, the choice is mine.)*
