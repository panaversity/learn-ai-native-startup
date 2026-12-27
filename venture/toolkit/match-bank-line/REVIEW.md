# Review of match.ts

Reviewer: the founder's AI co-founder, at the founder's request ("complete all by your own").
Reviewed against `SPEC.md` and `match.test.ts`.

## Checklist
- **Does the code do only what the spec says?** Yes: same currency, exact signed amount, 3-day window in either direction, the reference rule, none/one/ambiguous, and input validation. No logging, no side effects, no network.
- **Did a test change to make it pass?** No. Every original test is unchanged; one test was added during this review (below).
- **Is any case in the spec untested?** Cases 1-9 each have a test. Case 10 is tested for the line, the list and the date; the transaction path is the gap this review found.
- **Empty input, wrong type, huge list?** An empty list returns `none`; wrong types throw; the work is one pass over the list (O(n)), so a huge list is fine.
- **Anything I can't explain?** No - every line has a reason in a comment.

## The mistake the review caught
`assertTransaction` checked the id, the amount and the currency, but never the date. A transaction with an invalid date was silently accepted whenever it never reached the date filter (for example, because its amount differed). That contradicts rule 7 ("invalid input throws") and could hide a corrupted transaction.

**Evidence:** I wrote the test "validates every transaction's date, even when it never becomes a candidate" and ran it against the first version - it failed. I then added `parseDay(transaction.date)` to `assertTransaction`, and it passed. No existing test was changed.

## Open questions for the founder
- Currency codes are compared exactly, so `"USD"` and `"usd"` would not match. Should they be case-insensitive?
- Two different transactions with the same id would both appear in the ambiguous list. Should ids be required to be unique?
