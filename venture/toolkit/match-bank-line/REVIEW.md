# Review of `match.ts`

## Part 1: the AI developer's own review (2026-12-22)

| Checklist question | Finding |
| --- | --- |
| Does the code do only what the spec says? | Yes. Each rule in the code carries its rule number from `SPEC.md`. |
| Did the AI change a test to make it pass? | No. The tests were committed before the code, and `match.test.ts` has no later commit. |
| Is any case in the spec untested? | No: 17 cases, 17 tests. |
| Empty input, a wrong type, a huge list? | An empty list gives `no_open_documents`. A bad amount or date throws. 200,000 documents took about 0.4 seconds. |
| Anything hard to explain? | The search pattern in `numbersIn`. Read it slowly: a prefix, digits, and nothing touching either end. |

Then the AI tried inputs that no test covers, and found four gaps. **None is fixed.** The step asks the founder to decide.

1. **A cut-off reference (most serious).** Banks shorten references. If "INV-104" arrives as "INV-10" and both invoices are open for the same amount, the code matches INV-10 *by reference*, its strongest answer, and it is wrong. This is the "customer B pays customer A's invoice" mistake.
2. **Invoice numbers with a year.** `INV-2026-104` isn't read at all. With only `INV-2026-105` open for the same amount, the code suggests it as an `amount_and_date` match, though the reference names another invoice.
3. **"INV-10, 11".** Only INV-10 is read, so the second invoice is missed. The amount rule usually stops a wrong match.
4. **Currency in lower case.** "eur" doesn't equal "EUR". This is safe (no match), but it would puzzle a user.

## Part 2: the founder's review

*To be written by the founder: go through the checklist on `match.ts` yourself, then name the mistake you caught or which gap above you want closed first, and why.*
