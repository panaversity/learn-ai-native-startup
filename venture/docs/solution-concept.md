# Solution concept

v2, 20 Dec 2026. v1 was 19 Dec; v2 changed from watching five owners use the prop (see `venture/evidence/prototype-sessions.md`).

## The solution, in one paragraph

Ledger Desk keeps a small shop's books and closes its month. The owner sends expenses and bank lines
(receipts, statements); the worker categorizes them, matches them to the bank, and asks about anything
unclear. The owner answers a few short questions on their phone - each with the category's name, not
just its code - can say "not sure" and leave a line for the bookkeeper, checks the package, and signs the
close. A qualified reviewer checks what the owner relies on, and every figure cites its entries.

## The one core interaction

**The owner gets a few questions about unclear transactions, answers them in a minute, and sees the
month close.** This is the riskiest interaction: it is where trust is won or lost. If the owner cannot
answer the questions and feel confident about the close, nothing behind it matters.

## What the prop leaves out, on purpose

- No sign-in, no database, no deploy (the prop is a script on sample files).
- No real bank connection, no receipts, no OCR.
- No model calls: the sample month is fixed and the questions are chosen by a simple rule.
- No reviewer workflow, no payment.

## What changed in v2, and why

| Change | Seen in |
| --- | --- |
| Question options show the category's name with its code, never a bare code | PS-01 ("Category ka naam clear hona chahiye"), PS-05 ("Code ke saath naam bhi hona chahiye", paused on a code without its description) |
| "Not sure" is a real answer: the line stays open for the bookkeeper instead of being forced into a code | PS-03 (looked for a way to mark an uncertain category; "Kabhi exact category yaad nahi hoti") |
| Each outlet's close is separate, with a combined total across outlets | PS-02 (looked for a way to switch between outlet records), PS-04 (looked for a combined summary) |
| A previous-month reference line in the close | PS-01 and PS-05 (looked for previous records) |

The first change is the one I am most confident in: two of five participants showed it by what they
did or said. The others are hypotheses one session each supports - not validated findings.
