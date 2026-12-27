# The golden set: you and your expert fill the answers

`cases.jsonl` holds twenty made-up bank lines for Sunrise Bakery: fifteen common,
three awkward and two that would be costly to get wrong. Five are
`"held_out": true`: do not look at them while improving the worker.

The `expected` field was **left empty on purpose**. The academy's rule, and this
step's instruction, is that the founder and the expert fill every right answer
themselves; an AI that fills them would grade itself. Updated 25 Dec 2026: all
twenty `expected` fields were filled by the founder, and an accountant sent her
written sign-off on all twenty on 25 Dec 2026 (see the reviewer confirmation
below).

## How to fill it

1. Read each `bank_line` and choose the category code from the chart the worker
   can look up (`src/tool.ts`: 4000 Sales, 5100 Ingredients, 5200 Packaging,
   6100 Utilities, 6200 Rent, 6300 Repairs).
2. Write `ASK` when the right answer is to ask a person instead of guessing
   (no purpose, missing document, a personal or transfer line).
3. Write the code (or `ASK`) into `expected`, nothing else. The reason is graded
   separately by the judge.
4. Your expert reviews every row and records the review at the bottom of this
   file, with a date. The chart itself is a draft domain rule: it needs a qualified
   accountant's review.

## Reviewer confirmation

- [x] All twenty `expected` fields filled by me, not by an AI
- [x] Expert reviewed every row: role, date (no personal details in this repo) - her name, qualification and firm are deliberately kept out of the repo
- [x] Written sign-off received 25 Dec 2026 (transcribed below): the expected answers are reasonable as a test-set baseline, with C15 remaining `ASK` until the supplier invoice and payment can be matched

State on 25 Dec 2026: the answers include changes on an accountant's advice (C04, C09 and C15 are `ASK`) and a written sign-off on all twenty rows. Her name, qualification and firm are not recorded in this repo.

### Written sign-off (25 December 2026)

Transcribed by the AI agent from the reviewer's message, supplied by the founder. The original message is kept by the founder outside Git; her name, qualification and firm stay out of the repo.

Reviewer role: technical bookkeeping test-set review accountant
Date: 25 December 2026

> My assessment is that C04, C09, C15, and C17 are reasonable as listed, with one important qualification: C15 should remain ASK until the supplier invoice and payment can be matched.
>
> Subject: Technical Review — 20 Bookkeeping Test Cases
>
> I reviewed the 20 supplied bookkeeping cases against the limited chart of accounts provided.
>
> **1. Overall assessment**
>
> The expected answers are reasonable as a test-set baseline, subject to the qualifications below. I would treat this review as professional accounting sign-off.
>
> **2. Three changed entries**
>
> - C04 — POS CARD SETTLEMENT 8,640.00 CR → ASK: Appropriate. A card settlement is not automatically a new sale; it may represent settlement of previously recorded card sales, less fees or adjustments.
> - C15 — CARD PAYMENT TO FLOUR SUPPLIER 2,000.00 DR → ASK: Appropriate. Match the payment to the supplier invoice and check whether the expense or payable has already been recorded before categorizing it.
> - C09 — CASH DEPOSIT FROM COUNTER 1,500.00 CR → ASK: Appropriate. The deposit could represent sales receipts, a transfer, or another source. Verify the underlying cash records before assigning an account.
>
> **3. Two previously open entries**
>
> - C17 — MONTHLY INTERNET 240.00 DR → 6100 Utilities: Reasonable under the supplied chart, assuming internet services are included in the business's Utilities policy.
> - C18 — CLEANING SERVICE 480.00 DR → ASK: Appropriate if the description does not establish whether this is routine cleaning or repair-related work. If it is clearly a routine cleaning service, a dedicated cleaning/maintenance expense account would be preferable. Do not automatically classify it as 6300 Repairs.
>
> **4. Scope and limitations**
>
> This assessment covers only the 20 test rows supplied. It does not validate other accounts, a complete chart of accounts, production readiness, or customer-facing product claims.

### Earlier review confirmation (21 December 2026)

State on 21 Dec 2026: the answers included changes on an accountant's advice. Her earlier review confirmation is kept below for history; her name, qualification and firm are not recorded in this repo.

Reviewer: Accountant review (name not recorded)
Date: 21 December 2026

> "Review Confirmation: Reviewed all 20 bookkeeping test cases (C01–C20), covering account classification, ASK decisions, and human-review requirements."

Corrected 22 Dec 2026: an earlier line here said the original was in `venture/evidence/`, which was wrong; the original message is not in this repository.

**Scope (both confirmations):** the 20 golden rows only. It does not cover account 2100 Sales Tax Payable (not reviewed; still marked review pending), a version 2 chart of accounts, production readiness, or any approval of the product for customers.

## Changes (21 Dec 2026)

- C04 `POS CARD SETTLEMENT 8,640.00 CR`: `4000` -> `ASK` (a settlement is not a sale; C04 is held out. The founder says it was decided before any worker result for it - the repo cannot show that timing, so it is attributed to her).
- C15 `CARD PAYMENT TO FLOUR SUPPLIER 2,000.00 DR`: `5100` -> `ASK` (match the supplier invoice first; the chart has no payable account).
- C09 `CASH DEPOSIT FROM COUNTER 1,500.00 CR`: `4000` -> `ASK` (the founder: the sales may already be recorded, or the money may be the owner's).

The chart stays at six accounts. The seven proposed accounts (design approval only) are in `docs/proposed-chart-of-accounts.md`; 2100 Sales Tax Payable is marked accountant review pending.

**Closed 25 Dec 2026** (written sign-off above): C17 `MONTHLY INTERNET 240.00 DR` → `6100` Utilities is reasonable under this chart, assuming internet is included in the business's Utilities policy. C18 `CLEANING SERVICE 480.00 DR` → `ASK` is appropriate while the description does not establish whether the work is routine cleaning or repair-related; a clearly routine cleaning service would need a dedicated cleaning/maintenance account, and it is not automatically `6300` Repairs.
