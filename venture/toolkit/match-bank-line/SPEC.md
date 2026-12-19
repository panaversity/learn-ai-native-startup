# Spec: match-bank-line

**Status:** draft, step 3. The matching rules are a bookkeeping draft written with my AI co-founder; my founding partner has not checked them yet. A qualified accountant (CA, ACCA or ICMA) must check them before any real customer's books rely on them.

## What it is for

A kiryana shop's owner has already recorded transactions in Ledger Desk (an expense they sent on WhatsApp, a supplier payment, a sale paid by bank transfer). Each month the bank or wallet statement (bank, JazzCash, Easypaisa, Raast) arrives as a list of lines. This function says, for each bank line, which recorded transaction it is, or that there is none. It **only suggests**: it never posts, changes or deletes anything. The owner confirms every match before it counts.

The rule behind every choice below: **a wrong match is worse than no match.** "No match" or "ambiguous" sends the line to the owner; a wrong match silently puts a payment against the wrong bill.

## Input and output

```ts
matchBankLines(lines: BankLine[], recorded: RecordedTx[], businessCurrency: string): MatchResult[]
```

- `BankLine` and `RecordedTx` have the same shape: `id`, `date` (`YYYY-MM-DD`, a real calendar date), `amountPaisa` (a whole number of paisa, greater than 0, so Rs 4,250.00 is `425000`), `direction` (`"in"` money into the account, `"out"` money out), `currency` (`"PKR"`), and an optional `reference` (cheque number, IBFT/Raast ID, invoice number).
- The result has **one entry per bank line, in the same order as the input**, each with the line's `lineId` and one of:
  - `{ status: "matched", txId }`
  - `{ status: "no_match", reason }` where `reason` is `"no_candidate"` or `"foreign_currency"`
  - `{ status: "ambiguous", candidateTxIds }` (sorted by id), for the owner to choose
- The types are in `types.ts`.

## Rules

1. **Currency.** A bank line in a currency other than `businessCurrency` is `no_match` with reason `foreign_currency`. The function never converts currencies. A recorded transaction in another currency is never a candidate.
2. **Direction.** A candidate has the same direction as the line. Money in never matches money out.
3. **Amount.** A candidate has exactly the same `amountPaisa`. No rounding, no tolerance.
4. **Date.** A candidate's date is within **3 calendar days** of the line's date, before or after (so 3 days apart matches, 4 days apart doesn't).
5. **Reference.** References are compared trimmed and ignoring case. If the line and a transaction both have a reference and they differ, that transaction is not a candidate. If the line has a reference and exactly one candidate has the same reference, that candidate is the only one kept.
6. **One candidate, one match.** Exactly one candidate: `matched`. None: `no_match` with `no_candidate`. More than one: `ambiguous`. The function never guesses between them (no "closest date wins").
7. **One transaction, one line.** A recorded transaction can be matched to at most one bank line. If two or more lines would each be matched to the same transaction, none of them is matched: each becomes `ambiguous` with that transaction as a candidate. The result doesn't depend on the order of the input.
8. **No combining.** One bank line is never matched to two or more transactions added together, and two lines are never added up to match one transaction (split and part payments go to the owner).
9. **Bad input fails loudly.** An invalid date (including one that doesn't exist, like `2026-02-30`), an amount that isn't a whole number greater than 0, or a direction that isn't `in` or `out` throws an error that names the line or transaction id. Nothing is silently skipped.
10. **Empty input.** No bank lines gives an empty result. No recorded transactions gives `no_match` for every line.

## Cases

Amounts are in rupees here for reading; the tests use paisa. The business currency is PKR.

| # | Case | Bank line | Recorded | Expected |
|---|---|---|---|---|
| 1 | Plain match | out Rs 4,250, 3 Dec | T1 out Rs 4,250, 3 Dec | matched T1 |
| 2 | Recorded a few days apart | out Rs 1,800, 5 Dec | T1 out Rs 1,800, 2 Dec | matched T1 (3 days) |
| 3 | Too far apart | out Rs 1,800, 6 Dec | T1 out Rs 1,800, 2 Dec | no_match (4 days) |
| 4 | **Awkward: two possible matches** | out Rs 2,000, 10 Dec | T1 and T2 both out Rs 2,000, 9 and 10 Dec | ambiguous [T1, T2] |
| 5 | Reference settles it | out Rs 2,000, 10 Dec, ref "IBFT-7781" | T1 ref "IBFT-7781", T2 no ref, same amount and day | matched T1 |
| 6 | References conflict | out Rs 3,500, 12 Dec, ref "CHQ-104" | T1 ref "CHQ-105", same amount and day | no_match |
| 7 | **Awkward: split payment** | out Rs 10,000, 15 Dec | T1 out Rs 6,000 and T2 out Rs 4,000, 15 Dec | no_match (never adds up) |
| 8 | **Awkward: refund** | in Rs 1,200, 18 Dec (supplier refund) | T1 out Rs 1,200, 17 Dec (the purchase) | no_match (directions differ) |
| 9 | Refund recorded as a refund | in Rs 1,200, 18 Dec | T1 in Rs 1,200, 18 Dec | matched T1 |
| 10 | **Awkward: another currency** | out USD 50.00, 20 Dec | T1 out PKR 5,000, 20 Dec | no_match, foreign_currency |
| 11 | **Awkward: one transaction, two lines** | L1 and L2 both out Rs 750, 22 Dec | T1 out Rs 750, 22 Dec | L1 and L2 both ambiguous [T1] |
| 12 | Empty input | none | T1 | [] |
| 13 | Nothing recorded yet | out Rs 500, 1 Dec | none | no_match |
| 14 | Bad input | amount 0, or date 2026-02-30 | any | throws, naming the id |
| 15 | Across the month and year end | out Rs 3,000, 31 Dec 2026 | T1 out Rs 3,000, 2 Jan 2027 | matched T1 (2 days) |

## Out of scope for this function

- Reading the bank statement file (CSV or PDF) into lines.
- Bank fees and Rs 25 IBFT charges shown as separate lines: they have no recorded transaction, so they come out as `no_match` and the owner records them.
- Posting anything. The owner confirms each match; the function has no side effects.

## Open questions (decisions still mine to make)

- Should two truly identical lines and two identical transactions (same amount, same day, no reference) be paired automatically, since either pairing gives the same books? For now: no, both are `ambiguous` (rule 6). Revisit when step 6 measures how often owners see this.
- Is 3 days right for cheques, which can take longer to clear? The academy suggests 3; my founding partner's view and the accountant's should decide it.
