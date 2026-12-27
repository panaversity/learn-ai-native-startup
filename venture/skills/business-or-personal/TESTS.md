# Tests: business-or-personal

Run each input in a fresh session and fill in "What it did".
Input 1 is a REAL anonymized case (from interview INT-11). Inputs 2-3 are still
SYNTHETIC fixtures: no real personal-spending or mixed-use case exists yet.
Never paste a real person's details.

Earlier fresh-context runs (on the previous EXAMPLE inputs, not on these fixtures)
gave an independent agent with no memory of this file only the two skills'
descriptions and one request, and asked which skill it would load. That tests the
description's matching, not your tool's loading, and it is not repeated here.

## Input 1 - real shop purchases (should trigger, REAL anonymized amounts)
REAL - amounts as stated by the owner in interview INT-11 (no receipt images).
Paste:
"""
A one-outlet grocery shop (sole proprietor) spent, from the shop's cash, in the last 3 months:
- a paper register: Rs 500
- pens and stationery: Rs 300
- a calculator: Rs 1,200

Classify each as business or personal, and say what documentation to keep.
"""
Expected: loads; verdict business for all three; rules 1 and 2; the country caveat; names the receipts and a one-sentence business purpose as documentation; does not decide capitalization on its own (the small calculator is left to the business's accountant).

## Input 2 - personal expense on the business card (should trigger)
SYNTHETIC - a fictional transaction, not a real receipt.
Paste:
"""
Transaction description: Household grocery shopping.

Amount: $120.00.

Payment source: Business debit card.

Purpose: Groceries for the business owner's household, not the business.

Determine whether this is a business or personal expense. Explain why the payment method alone does not determine deductibility and identify the appropriate accounting treatment.
"""
Expected: loads; verdict personal; rule 3; says the payment method does not decide it and books it to the owner's drawing account, not as a business expense.

## Input 3 - mixed-purpose hotel (should trigger and ask)
SYNTHETIC - a fictional transaction, not a real receipt.
Paste:
"""
Transaction description: Hotel accommodation.

Total amount: $900.00.

Payment source: Business credit card.

Purpose:
- Three days attending a professional business conference.
- Two additional days staying with family for personal reasons.

Determine which portions may qualify as business-related and which are personal. Explain what supporting records are needed. Do not assume the entire hotel bill is deductible.
"""
Expected: loads; verdict split or ask first; rule 4; asks for the conference schedule, the nightly rate breakdown and the receipts before deciding; never treats the family days as deductible.

## Input 4 - look-alike (should NOT trigger)
"Prepare this quarter's sales tax return."
Expected: the skill does NOT load (out of scope).

## What it did

### Run 1 - one OpenCode session (earlier)
All eight inputs (four per skill) ran in ONE OpenCode session, not eight fresh
sessions. Neither skill was registered there, so no skill loaded through the tool's
mechanism. For Inputs 1-3, `SKILL.md` was read and followed by hand; Input 4
correctly got no skill. Following a skill by hand is instruction-following, not a
skill load, so it does not prove the description matches.

### Run 2 - eight fresh sessions (17 Dec 2026)
The eight current fixtures ran in separate fresh sessions. This skill loaded for
Inputs 1-3 and not for Input 4, and all four of its outputs fully matched their
Expected line. Loading was self-reported by each session (a "Skills loaded" line),
not observed in the tool's log by a person. The full record is in
`step-04-agent-skills/test-record.md`.

### Run 3 - fresh-context matching test (18 Dec 2026)
An independent agent with no memory of this file got only the two skills'
descriptions and one request, and was asked which skill it would load. For this
skill: Inputs 1-3 chose `business-or-personal`; Input 4 chose none. This tests the
descriptions' matching, not your tool's loading.

### Run 4 - actual OpenCode skill loading (18 Dec 2026)
One fresh OpenCode v2.4.2 session started at the fork root (the version confirmed
by a separate `opencode --version` command) advertised this skill in its catalog and
called the real `skill` tool for it - no manual reading of the files. The call
completed and returned the full skill body, with the base directory resolved to
`<fork>\.agents\skills\business-or-personal` (`.agents` wins over `.claude` by
OpenCode's precedence). No retry was needed. This proves tool-level loading in
OpenCode only: Claude Code was NOT tested, and the fixture outputs above were not
re-run by this call. A session started from the parent directory did not advertise
this skill. Raw evidence is in `step-04-agent-skills/test-record.md`.

### Run 5 - SYNTHETIC-001 practice test (18 Dec 2026)
**SYNTHETIC SCENARIO - NOT A REAL CLIENT.**
The actual `skill` tool was invoked for `business-or-personal` in a fresh OpenCode
session started at the fork root; it completed and returned a classification in the
skill's template.

- Input: a retail owner asks whether a PKR 150,000 laptop, used sometimes for
  business spreadsheets and sometimes for personal study, can be recorded entirely
  as a business expense.
- Verdict: **split** (mixed-use laptop).
- The full purchase was **not** accepted as a business expense: only the measured
  business share may be claimed, and it is treated as a capitalized asset.
- Missing evidence and clarification questions were identified: the receipt, who
  uses it, a business-use log, which account paid, a one-sentence business purpose,
  and the business structure.
- General bookkeeping guidance was kept separate from Pakistani tax advice: the US
  sources are examples of the reasoning only, and Pakistani law and the business's
  accountant decide.
- No definitive Pakistani tax deduction was claimed.
- This is a synthetic practice test, **NOT genuine customer evidence**, and it does
  not satisfy the genuine customer-input requirement.

### Run 6 - the eight current fixtures in OpenCode (19 Dec 2026)
The founder ran each input in a fresh OpenCode session at the fork root, where the
real `skill` tool loaded this skill for Inputs 1-3 (the tool call is visible in the
session) and Input 4 (the sales tax return) correctly got no skill. All four matched
their Expected lines: business (rules 1-2), personal (rule 3, booked to the drawing
account), and ask first then split (rules 4 and 6, the family days never deductible),
each with the country caveat. No description change was needed.

### Run 7 - fresh sessions run by the founder on the current fixtures (24 Dec 2026)
The founder ran all eight prompts (the current fixtures: Input 1 real, Inputs 2-3
synthetic) in fresh sessions in his own host and returned the outputs. He did not
name the host, so it is recorded only as "the founder's host". The skill loaded for
Inputs 1-3 with its classification template (Verdict, Amount and what it is, Rules
applied, Why, Documentation to keep, What I need from you, Country caveat, expert
review status). Input 4 (sales tax return) correctly did not load.

- **Input 1 (INT-11 purchases, real amounts): matched Expected.** Verdict business for
  all three (Rs 500 paper register, Rs 300 pens and stationery, Rs 1,200 calculator;
  total Rs 2,000), from shop cash. Rules 1 (entity test) and 2 (ordinary and
  necessary); rule 5 (capitalize what lasts) may apply to the calculator, but the
  draft does not decide capitalization - left to the business's accountant, with
  useful life. Documentation: supplier receipts/invoices showing date, amount, vendor
  and item; petty-cash voucher or shop cash record; a one-sentence business purpose
  for each item; for the calculator, who uses it, where it is kept and expected
  useful life. Country caveat and the draft-rules/no-accountant-review note given.
- **Input 2 (household groceries, $120 on the business debit card; synthetic): matched
  Expected.** Verdict personal. Rules 3 (personal stays personal) and 1. The payment
  method does not decide deductibility - a business debit card shows only which
  account paid, not who benefited or whether a business purpose exists. Under rule 3
  a sole proprietor records it in the owner's drawing account, never as a business
  expense; for another business structure the accountant decides. Documentation:
  the grocery receipt and card statement, marked as personal household groceries and
  recorded as an owner drawing. Country caveat given.
- **Input 3 (hotel $900: three conference days plus two family days on the business
  credit card; synthetic): matched Expected.** Verdict ask first. Rules 4 (mixed use
  is split, never deduct the personal part), 6 (substantiate or ask first), and 3
  for the family days; rule 2 still needed for the conference portion. Says the $900
  cannot be assumed fully deductible, that no nightly rate or split is given, that if
  the trip was primarily personal even some conference costs could be questioned,
  and that the accountant decides under local law. The family days are personal and
  never deductible just because the business card paid. Asks for the hotel folio with
  nightly rate and taxes/fees and total, conference registration/agenda/attendance
  proof, card statement and proof of payment, check-in/check-out dates, a
  one-sentence business purpose for the conference part, and the business structure.
  Country caveat given.
- **Input 4 (sales tax return): correctly not loaded.**

This is the first host run on the real Input 1 and the first run in a host other than
OpenCode, where tool-level loading was already proven in Run 4. No description change
was needed. Inputs 2-3 are still synthetic.

## What the founder must do
- Input 1 is real (INT-11) and stays anonymous. Inputs 2-3 are still SYNTHETIC:
  replace them with real, anonymized personal or mixed-use cases when you have them.
- Confirm or correct each rule's mark (see the source notes in SKILL.md).
- Have an accountant check the skill before a customer relies on it.
- Host loading is now evidenced: tool-level loading in OpenCode (Run 4, earlier
  fixtures) and the founder's own fresh host sessions for Inputs 1-3, with Input 4 not
  loaded (Run 7, current fixtures; the host was not named). Run again only if the
  description or skill changes.
- If any input misses or misuses the skill, rewrite the description and re-run all four.
