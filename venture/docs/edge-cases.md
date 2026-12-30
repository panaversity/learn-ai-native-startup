# Edge cases (step 45)

> **Status, 16 Dec 2026:** 20 cases in `product/test/edge-cases/cases.jsonl`, all passing. **They are the co-founder's drafts** from how small shops write names and amounts, not yet the founding partner's own real scenarios. They do not count as the expert's edge cases until the partner confirms each one or replaces it with a case they have seen.

## How a new case is added

1. A real scenario happens (the partner remembers one, a pilot owner corrects the worker, or a review finds one).
2. Write it anonymised in one line of `cases.jsonl`: the input, what the books must do, and **why a generic competitor would get it wrong**. Synthetic names only; never a real customer's name or amount.
3. Run `npm test`. If Ledger Desk gets it wrong, fix the code (Claude Code writes the fix; the founder reviews), and if the case is a rule of the trade, write it as a **draft** document in `venture/ksor/` for the partner and the accountant to approve. Skills that encode it name the KSoR document and its version.
4. Mark the case "confirmed by the partner, <date>" in the table below.

| Area | Cases | Confirmed by the partner |
| --- | --- | --- |
| Names (spellings, shop names, short names, shared first names) | EC-01 to EC-08 | none yet |
| The shop's own name rules (step 44) | EC-09, EC-10 | none yet |
| Money (exact paisa, commas, negatives, three decimals) | EC-11 to EC-15 | none yet |
| The door (redelivery, double "haan", zero, "nahi" is final, staff can't post) | EC-16 to EC-20 | none yet |

Accept and reject signals: each owner answer is already recorded with its outcome in `experience` (step 43). A reason for each correction ("why was this wrong?") is not asked yet: the worker would need one more question after "nahi", which the founder decides.
