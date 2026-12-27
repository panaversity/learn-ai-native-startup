# Proposed chart of accounts (version 2)

**Status: proposed, design approval only - not a final chart.** The golden set in
`golden/cases.jsonl` keeps its six accounts (4000, 5100, 5200, 6100, 6200, 6300);
none of the accounts below is added to it.

| Code | Name | Would answer | Status |
| --- | --- | --- | --- |
| 2000 | Accounts Payable | C15: a supplier invoice already recorded, so the payment clears the payable | proposed |
| 2100 | Sales Tax Payable | C11: tax collected or paid is a liability, not an expense | **accountant review pending** |
| 3100 | Owner Drawings | C16: an owner withdrawal is never an expense | proposed |
| 4100 | Sales Returns | C13: a refund to a customer | proposed |
| 6400 | Staff Salaries | C07 | proposed |
| 6500 | Bank Charges | C08 | proposed |
| 6600 | Cleaning | C18 | proposed |

## Notes

- **2100 Sales Tax Payable** is marked accountant review pending: whether sales
  tax is one liability account, and how it is split by jurisdiction or period,
  is the accountant's call.
- **C04 and C09 stay `ASK`** in the golden set: a card settlement or a cash
  deposit is not proof of a new sale.
- The larger chart is a separate version 2, to be designed after the accountant
  answers; nothing here changes the worker's chart (`src/tool.ts`).
