# Decision log

One row per decision. Who decided is: me, a rail of the academy, an academy default I kept, or a suggestion I accepted.

| Date | Decision | Options considered | Who decided | Why | Evidence | What would change it |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-09 | Company working name: CloseBook. Bookkeeping and the monthly close for small businesses and retailers. | (1) Ledger Desk, the academy default; (2) an AI-agent tooling venture from my own work; (3) CloseBook, the default domain with my own name and angle | me | I keep the academy default domain, so the steps give me a real field and an expert to check my work. The close is repeatable work with clear rules, and I can test it with a few shops near me. My AI-engineering background helps me build it, but I know nothing yet about accounting rules. I have no customer and no revenue. | Step 00 notes; the academy cost page (free tiers only); my background in AI engineering and automations | A named accounting expert says the close is a bad first problem; or interviews show shops will not pay for this; or I find a domain where I already have access to customers |
| 2026-12-09 | The tiny worker only suggests a category for a bank line. It never posts a journal entry. | (1) The worker posts the entry itself; (2) the worker suggests a category and a reason, and a person approves; (3) the worker only lists the possible categories with no suggestion | me | A wrong posting moves a shop's books and needs an accountant to fix. A suggestion with a reason is fast to check and costs little. My accounting knowledge is not enough to let anything post alone, and no expert has signed the rules yet. | The step 2 loop and tests; the rules in `venture/CLAUDE.md` | An accounting expert signs a written rule set and a small pilot shows the suggestions are almost always right, with a person still approving |
| 2026-12-22 | A bank line's reference can veto a match, and dates are measured from the expected payment date. | (1) Ignore a reference that disagrees when amount and date fit; (2) let the reference veto; (3) measure three days from the issue date | the co-founder's suggestion; **not yet confirmed by me** | Matching one customer's payment to another's invoice is hard to notice and costly. An invoice with 30-day terms is rarely paid within three days of issue. | `venture/toolkit/match-bank-line/SPEC.md`; an AI playing the expert, no accountant yet | A qualified accountant says otherwise, or real bank lines show most references are wrong |

## Open questions

- Which part of the monthly close hurts shops most: bank reconciliation, bills, or stock?
- Who signs the rules: an accountant in practice, or a shop's own bookkeeper?
