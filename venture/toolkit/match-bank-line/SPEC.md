# Spec: `matchBankLine`

**Status:** draft. Written by the AI developer with an AI playing a bookkeeping expert, at the founder's request. The founder reviewed the nine rules on 2026-12-27 and agreed with all of them. No qualified accountant has checked it.

**Job.** Take one bank line and the open documents of the same company, and *suggest* which document it settles. It never posts, never changes its input, and never guesses.

## In and out

- **Bank line:** `date` (`YYYY-MM-DD`), `amountMinor` (a positive whole number of the currency's smallest unit), `currency`, `direction` (`in` or `out`), `reference` (free text, may be empty), `isReversal`.
- **Open document:** `id`, `number` (such as `INV-104`), `kind`, `openMinor` (what is still unpaid, not the original total), `currency`, `expectedDate` (the promised payment date, else the due date; never the issue date of a document with payment terms).
- **Result**, one of:
  - `match`: one `documentId`, and its `basis`: `reference` or `amount_and_date` (weaker, so a person should look twice)
  - `ambiguous`: every `documentIds` that fits
  - `no_match`: a `reason`, and `nearMissIds`, the documents that passed every earlier rule

## Rules, in this order

1. A line the bank marks as a reversal is never matched: `reversal`.
2. Read document numbers from the reference. Ignore case, and allow a space, a hyphen or nothing between prefix and digits. Only prefixes used by the open documents count. The number must stand alone: `INV-10` is not in `INV-104`, `XINV-10` or `INV-10-4`. `INV-010` and `INV-10` differ.
3. Two or more different numbers in the reference: `several_documents_referenced`. One payment for several documents is for a person.
4. The same currency, else `currency`.
5. Money **in** settles a sales `invoice` or a `supplier_credit`. Money **out** settles a `bill` or a `customer_credit`. Else `direction`.
6. Exactly the same amount, else `amount`. There is no tolerance, so part payments, fees and split payments go to a person.
7. `expectedDate` within three calendar days, before or after, day three included. Else `date`.
8. If the reference names a document, only that document may match. If it isn't one of those left: `reference_conflict`. Banks cut references short, so if another document left has a number that begins with the named one, both stay (INV-10 and INV-104).
9. One left: `match`. More than one: `ambiguous`. An empty list: `no_open_documents`.

Bad input (an amount that isn't a positive whole number, a date that doesn't exist) throws an error. It is a bug in the caller, not a "no match".

## Cases

| # | Bank line | Open documents | Answer |
| --- | --- | --- | --- |
| 1 | in 45000 EUR, 10 Mar, "INV-104" | INV-104, 45000 EUR, 9 Mar | match by reference |
| 2 | in 45000 EUR, 10 Mar, "inv 104 thanks" | INV-10 and INV-104, same amount and date | match INV-104 |
| 3 | the same, "INV-10" (awkward: maybe INV-104 cut short) | the same | ambiguous, both. *Until 2026-12-27: match INV-10* |
| 4 | the same, "payment thanks" (awkward: two possible matches) | the same | ambiguous, both |
| 5 | out 128050 USD, 5 Apr, no reference | BILL-77, 8 Apr | match by amount and date |
| 6 | out 128050 USD, 4 Apr | BILL-77, 8 Apr | no match: date; near miss BILL-77 |
| 7 | in 128050 USD | BILL-77 | no match: direction |
| 8 | out 6000 USD, "CN-5 refund" (awkward: a refund) | customer credit note CN-5 | match CN-5 |
| 9 | in 97100 USD, "INV-201" (awkward: a fee was taken) | INV-201, 100000 | no match: amount |
| 10 | in 30000 EUR (awkward: another currency) | INV-202, 30000 USD | no match: currency |
| 11 | in 75000 USD, "INV-98" (awkward: the reference disagrees) | only INV-104, 75000 | no match: reference_conflict |
| 12 | in 50000 USD, "INV-301 INV-302" (awkward: one payment, two invoices) | 20000 and 30000 | no match: several_documents_referenced |
| 13 | in 40000 USD, "INV-310" (the last instalment) | INV-310, 40000 still open | match |
| 14 | in 45000 EUR, marked as a reversal, "INV-104" | INV-104 | no match: reversal |
| 15 | any line | no documents | no match: no_open_documents |
| 16 | 45000.5, 0 or 30 February | any | throws |
| 17 | in 45000 EUR, "INV-10-4" and "XINV-10" | INV-10 only | match by amount and date, never by reference |
| 18 | in 45000 EUR, "INV-10" | INV-10, and INV-104 and INV-105 with another amount or date | match INV-10 by reference |

## The mistake that would hurt most

Matching customer B's payment to customer A's invoice for the same amount. The bank still reconciles, so nobody notices; A is never chased and B gets a reminder. Rules 8 and 9 and the `basis` field exist for this.
