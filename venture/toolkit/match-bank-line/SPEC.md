# Spec: matchBankLine

## What it does
Matches **one** bank line from the business's bank statement to **at most one** transaction already recorded in the books - or says why it can't.

## Inputs and output
```ts
type BankLine = {
  id: string;            // the bank's own id for the line
  amountCents: number;   // signed integer cents: money out is negative
  date: string;          // "YYYY-MM-DD", the bank's posting date
  currency: string;      // ISO code, e.g. "USD"
  reference?: string;    // the bank reference, when there is one
};

type Transaction = {
  id: string;
  amountCents: number;   // signed integer cents, as recorded
  date: string;          // "YYYY-MM-DD"
  currency: string;
  reference?: string;
};

type MatchResult =
  | { status: "matched"; transactionId: string }
  | { status: "ambiguous"; candidateIds: string[] }
  | { status: "none" };
```

## Rules (in order)
1. Only transactions in the **same currency** as the line are candidates. A line in another currency never matches.
2. The amount must be **equal exactly, sign included**. A refund is its own transaction with the opposite sign, so a refund line matches the refund transaction, never the original sale.
3. A **split payment** (one bank line covering several transactions) is **not** matched: one line matches one transaction only.
4. The transaction date must be within **3 calendar days** of the line date, inclusive, in either direction.
5. If the line has a reference **and** the transaction has one, they must match after trimming and ignoring case. If the line has a reference and a candidate has none, the candidate is **rejected**: the bank gave a reference, and a transaction that cannot confirm it is not safe to post.
6. Zero candidates → `none`. One → `matched`. Two or more → `ambiguous`, listing every candidate id, sorted.
7. Invalid input (wrong type, bad date, non-integer cents) **throws** an Error: a silent wrong match in bookkeeping is worse than a stopped run.

## Cases
| # | Case | Expected |
| --- | --- | --- |
| 1 | Exact amount, same day, same currency | matched |
| 2 | 3 days apart, earlier or later | matched |
| 3 | 4 days apart | none |
| 4 | Two possible transactions | ambiguous, both ids |
| 5 | Split payment: line 100.00, transactions 60.00 + 40.00 | none |
| 6 | Refund: line +50.00 against the original sale -50.00 | none; matched against a +50.00 refund |
| 7 | Transaction in a foreign currency | none |
| 8 | Reference mismatch, or line reference with no transaction reference | none |
| 9 | Empty transaction list | none |
| 10 | Wrong input type, bad date, non-integer cents | throws |
