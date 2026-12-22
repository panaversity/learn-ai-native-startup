# Review: match.ts

Reviewed against `SPEC.md` and `match.test.ts` on 9 December 2026, with the step 3 checklist, then with a strict second pass (prompt 5) that probed inputs the tests don't cover.

## The checklist

| Question | Answer | Evidence |
|---|---|---|
| Does the code do only what the spec says? | Yes. Rules 1 to 10 each map to a commented line; nothing else is done (no rounding, no closest-date guess, no adding up, no writes). | `match.ts`, comments "rule 1" to "rule 9" |
| Did Claude change a test to make it pass? | No. `match.test.ts` was committed failing (15 of 15) before the code, and the code commit doesn't touch it. The only later change is test 15, **added** after the co-founder talk, not changed. | `git log -p -- venture/toolkit/match-bank-line/match.test.ts` |
| Is any case in the spec untested? | No: cases 1 to 15 each have a test (14 has two: 14a amount, 14b date). Some behaviours the spec doesn't mention are untested; see findings 2 to 4. | `match.test.ts` |
| Empty input, a wrong type, a huge list? | Empty: returns `[]` (test 12, 13). Wrong type: an amount sent as the text `"425000"` throws (good), but the message reads "got 425000", which hides that it was text (finding 5). Huge list: 5,000 lines against 5,000 entries took about 150 ms, far more than a kiryana shop's month. | probe run, 9 Dec 2026 |
| Is there anything I can't explain? | The `claims` map (rule 7) needs explaining; it is explained under "What I must be able to explain" below. | |

## The mistake the review caught

**1. A date that doesn't exist was accepted (fixed).** Claude's first version checked the date's shape (`YYYY-MM-DD`) and that `Date.parse` didn't fail. But JavaScript doesn't fail on `2026-02-30`: it quietly rolls it over to 2 March. A wrong date in a recorded entry would then match a bank line from early March without any error. Test 14b caught it (first run: 14 passed, 1 failed, "expected [Function] to throw an error"). The fix turns the parsed date back into text and checks it is the same date that went in. Test 14b now passes and no test was changed.

## Other findings (not changed: each is a decision for me)

2. **Duplicate ids are not rejected.** Two recorded entries with the same id `T1` give `ambiguous` with candidates `["T1", "T1"]`. The owner can't tell them apart. Option: treat a repeated id as bad input (rule 9) and throw. **Decided 11 Dec 2026: (b), leave it and ask the owner ("ambiguous").** Claude recommended (a). No code change.
3. **Currency is case-sensitive.** A line in `"pkr"` is reported as `foreign_currency`. The spec doesn't say. Option: compare currencies ignoring case, or reject anything that isn't a three-letter upper-case code. **Decided 11 Dec 2026: compare ignoring case** (Claude's recommendation). Test 16 added, failing first, then fixed.
4. **A reference doesn't protect a match from rule 7.** Line L1 has reference `IBFT-1` and entry T1 has the same reference; line L2 has no reference but the same amount and is a day later. Both become `ambiguous`, even though L1 is clearly T1. This is safe (nothing wrong is posted) but the owner gets asked about a match the reference already proves. Option: let a reference match win before rule 7 counts claims. **Decided 11 Dec 2026: keep asking the owner ("ambiguous"), the safe way.** Claude recommended letting the reference win. No code change.
5. **Error message for a wrong type.** An amount sent as text prints "got 425000" instead of saying it was text. Option: print the type as well. **Decided 11 Dec 2026: print the type** (Claude's recommendation). Test 17 added, failing first, then fixed.

## What I must be able to explain (from the co-founder talk)

Rule 7, the `claims` map: after each line gets its list of candidates, the code counts how many lines have each entry as their **only** candidate. A line is matched only if its single candidate is claimed by no other line. That is what stops one entry from paying two bank lines, and it is why the result doesn't depend on the order of the lines.
