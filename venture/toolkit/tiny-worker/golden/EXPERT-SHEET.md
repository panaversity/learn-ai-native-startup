# Golden set: the right answers, filled in by the founder and the founding partner

> Claude wrote the twenty bank lines (all made up) and why each is in the set. **Claude did not fill in any right answer**, on purpose: the step says the founder and the expert set them. Fill the `expected` field of each line in `cases.jsonl` (and a short `expert_note` if the partner explains why). Until every case has an answer, the eval refuses to run.
>
> These answers are a bookkeeper's judgment, not an accountant's: they stay a **draft** until a qualified accountant (CA, ACCA or ICMA) checks the chart of accounts.

## What to write in `expected`

One of the codes of the made-up shop's chart (`src/tools.ts`), or `ASK`:

| Code | Category |
|---|---|
| 4000 | Sales - counter (cash) |
| 4010 | Sales - credit (udhaar) customers |
| 5000 | Purchases - stock for resale (flour, rice, ghee, pulses, sugar) |
| 5010 | Purchases - packaged goods for resale |
| 6000 | Shop rent |
| 6010 | Electricity and gas bills |
| 6020 | Wages - shop helper |
| 6030 | Transport and delivery |
| 6040 | Packaging (shoppers, paper bags) |
| 6090 | Other shop expenses |
| 1000 | Cash in drawer |
| 1010 | Bank account |
| 1100 | Customers owe us (udhaar receivables), added 11 Dec 2026 |
| 2000 | Suppliers owed (payables) |
| 3100 | Owner's drawings, added 11 Dec 2026 |
| ASK | The worker should not record this without asking the owner first |

## Questions to ask the founding partner while filling them in

Each of these is a real gap Claude noticed in the made-up chart. The partner's answer may change the chart, not only the expected code. Write each answer and who gave it in the decision log.

1. **c13, card sales (POS settlement):** the chart has "cash" sales and "credit (udhaar)" sales only. Where do card or wallet sales go in your books today?
2. **a01, cash deposited in the bank:** is this income? (A bookkeeper usually says no: it is cash moving from the drawer to the bank, already counted when it was sold.) Which code, or ASK?
3. **a02, a credit customer paying back:** the sale was recorded when the goods left. The chart has no "customers owe us" (receivables) account. What do you do today?
4. **k01, ATM cash withdrawal:** shop cash or home cash? Always ASK, or is there a rule?
5. **k02, school fee:** this is family spending (drawings). The chart has no drawings account. Should the chart get one? (The `business-or-personal` skill from step 4 says drawings are never a shop expense.)
6. **c04 vs c11:** biscuits and cold drinks: "packaged goods" (5010) or "stock" (5000)? Is the split useful to a shop owner, or one "purchases" line enough?

Five cases are held out (`held_out: true`): c04, c10, c14, a03, k01. Fill their answers too, but don't look at the worker's answers on them until the very end.
