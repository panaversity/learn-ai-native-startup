# Review of `match.ts`

## Part 1: the AI developer's own review (2026-12-22)

| Checklist question | Finding |
| --- | --- |
| Does the code do only what the spec says? | Yes. Each rule in the code carries its rule number from `SPEC.md`. |
| Did the AI change a test to make it pass? | No. The tests were committed before the code, and `match.test.ts` has no later commit. |
| Is any case in the spec untested? | No: 17 cases, 17 tests. |
| Empty input, a wrong type, a huge list? | An empty list gives `no_open_documents`. A bad amount or date throws. 200,000 documents took about 0.4 seconds. |
| Anything hard to explain? | The search pattern in `numbersIn`. Read it slowly: a prefix, digits, and nothing touching either end. |

Then the AI tried inputs that no test covers, and found four gaps. **The first was closed on 2026-12-27, the founder's choice. The other three are open.**

1. **A cut-off reference (most serious).** Banks shorten references. If "INV-104" arrives as "INV-10" and both invoices are open for the same amount, the code matches INV-10 *by reference*, its strongest answer, and it is wrong. This is the "customer B pays customer A's invoice" mistake.
2. **Invoice numbers with a year.** `INV-2026-104` isn't read at all. With only `INV-2026-105` open for the same amount, the code suggests it as an `amount_and_date` match, though the reference names another invoice.
3. **"INV-10, 11".** Only INV-10 is read, so the second invoice is missed. The amount rule usually stops a wrong match.
4. **Currency in lower case.** "eur" doesn't equal "EUR". This is safe (no match), but it would puzzle a user.

## Part 2: the founder's review

**Chosen on 2026-12-27: close gap 1 first.** The co-founder recommended it when I asked, and I agreed.

What changed: "INV-10" no longer settles INV-10 when INV-104 is open with the same amount and a fitting date. Both are shown, and a person decides. The failing test is in commit `2d289e6`, the code in the one after it. Case 3 of the spec said the opposite before and was changed on purpose.

**Why this gap comes first (my words, put into English by the AI):** matching a transaction to the wrong invoice can cause serious mistakes in financial records, and the customer's payment status becomes wrong too. So I decided that ambiguous matches go to a person for review instead of being confirmed automatically.

**The code:** I understood it overall. The part I want to understand better is how it handles ambiguous matches and several candidate invoices.

**The three-day window (`WINDOW_DAYS = 3`):** reasonable, because a few days between the bank's date and the invoice's date can be normal. I keep three days for now, and would adjust it on real transaction data.

"I chose this approach because I believe financial accuracy and customer trust should take priority over automation speed."
