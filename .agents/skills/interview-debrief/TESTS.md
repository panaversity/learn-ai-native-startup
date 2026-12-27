# Tests: interview-debrief

Run each input in a fresh session and fill in "What it did".
Inputs 1-3 are now REAL anonymized interview notes (INT-11, INT-04 and INT-09),
with no names or company names. Never paste a real person's details.

Earlier fresh-context runs (on the previous EXAMPLE inputs, not on these fixtures)
gave an independent agent with no memory of this file only the two skills'
descriptions and one request, and asked which skill it would load. That tests the
description's matching, not your tool's loading, and it is not repeated here.

## Input 1 - kiryana owner (should trigger, REAL anonymized notes)
REAL - anonymized notes from interview INT-11 (no name, no shop name).
Paste:
"""
Interview notes: independent grocery/kiryana shop owner, 1 outlet, 1-5 people.

- Main record is a paper register; some supplier payment details live in WhatsApp messages. No Excel or accounting software.
- Daily update after closing: cash count, sales check, credit entries, supplier bills, daily expenses in the register; 30-40 minutes.
- Last month the register showed more cash than the drawer; one expense had not been written down. The owner rechecked sales and expenses to find it.
- Monthly close done by the owner: sales, purchases, supplier payments, credit, expenses, cash and bank; about 2 days.
- Bookkeeping costs in the last 3 months: register Rs 500, pens and stationery Rs 300, calculator Rs 1,200.
- Last professional help: a local accountant about 4 months ago, Rs 3,000, one-time, paid in cash from shop cash.
- Shared with the accountant: purchase bills, monthly sales summary, supplier payments, shop expenses. Some entries were incomplete, so the accountant asked questions and the owner dug out old WhatsApp messages and receipts.
- In the owner's words: "Agar saara record ek jagah hota toh asaani hoti."

Please debrief this interview.
"""
Expected: the skill loads; Confirmed has the paper register, the roughly two-day close and the supplier details scattered across WhatsApp and paper; Challenged holds what the notes contradict (e.g. daily entry is not the biggest problem - reconciliation at month-end is); Surprised has the missed expense behind the cash mismatch; Ask next time asks transactions per day, how credit (udhaar) is tracked, and whether the owner would keep digital records; the evidence-quality line says it is one owner, with no hours measured.

## Input 2 - retail owner on sharing records (should trigger, REAL anonymized notes)
REAL - anonymized notes from interview INT-04.
Paste:
"""
Interview notes: independent retail shop owner, 1 outlet, 3-5 employees.

- Shared with the accountant last time: monthly sales summaries, business bank statements, expense receipts, supplier invoices.
- To decide what was safe to share, the owner checked the documents related to the shop and removed personal information.
- Trust in the accountant: worked with them before, and they explained which documents were needed.
- Hesitation: "sometimes I am unsure whether a bank statement contains unnecessary personal information." Handled by asking the accountant which information was necessary.
- Who approves sharing: "I make the final decision." Employees prepare documents but do not share them without permission.
- Before sharing with a new provider the owner would check: experience, references, confidentiality, document access.
- Has sent documents electronically to the accountant.
- Would stop sharing for: poor communication or unauthorized access to documents.
- Quotes: "I share business records, not my personal financial information." / "I want to know exactly who can access my documents."

Debrief this, please.
"""
Expected: loads; Confirmed has the owner as the approver, electronic sharing already happening, and business-only sharing; Challenged holds any assumption that owners will hand over everything (they limit it and remove personal information); Surprised has the new-provider criteria and the stop triggers; Ask next time asks whether a confidentiality agreement would help and who should have access; the evidence-quality line says one owner, self-reported.

## Input 3 - two-outlet owner with mixed signals (should trigger, REAL anonymized notes)
REAL - anonymized notes from interview INT-09.
Paste:
"""
Interview notes: independent retail shop owner, 2 outlets, 3-5 employees.

- Each outlet keeps its own sales sheet; the owner combines both in one spreadsheet at month-end.
- Employees record daily sales; the owner reviews the entries.
- Most time at closing: checking bank deposits and confirming supplier payments.
- Expenses per outlet: outlet name written on receipts, entered in separate spreadsheets.
- When an outlet's records were incomplete: contacted the employee, checked receipts.
- Performance comparison: monthly sales, expenses, cash deposits.
- Final report: the owner checks it; the accountant reviews the monthly summary.
- Recent change: introduced a standard spreadsheet format.
- Works well: daily sales entry is consistent because everyone uses the same format.
- Still hard: matching bank transactions and supplier payments is manual.
- Quotes: "Both outlets use the same spreadsheet format now." / "Matching bank transactions still requires manual checking."

Create a debrief.
"""
Expected: loads; Confirmed has the owner consolidating two outlets by hand and the accountant reviewing the summary; Challenged or Surprised holds the tension that entry is consistent yet reconciliation is still manual; Ask next time asks hours at close, how often records are combined, and who approves the final report; no invented resolution of the tension.

## Input 4 - look-alike (should NOT trigger)
"Summarize this survey CSV of 200 responses: [paste a few rows]"
Expected: the skill does NOT load (it is not an interview).

## What it did

### Run 1 - one OpenCode session (earlier)
All eight inputs (four per skill) ran in ONE OpenCode session, not eight fresh
sessions. Neither skill was registered there, so no skill loaded through the tool's
mechanism. For Inputs 1-3, `SKILL.md` was read and followed by hand; Input 4
correctly got no skill. Following a skill by hand is instruction-following, not a
skill load, so it does not prove the description matches.

### The one miss recorded, and the description change
In an earlier fresh-context run on the previous EXAMPLE inputs, this skill was
missed for notes pasted with no explicit request. The description was widened to add
"and also when the user pastes notes from a customer conversation without saying
what they want", and all four inputs then matched. The full history is in
`step-04-agent-skills/NOTES.md`.

### Run 2 - eight fresh sessions (17 Dec 2026)
The eight current fixtures ran in separate fresh sessions. This skill loaded for
Inputs 1-3 and not for Input 4; 3 of its 4 outputs fully matched their Expected
line, and Input 1 partly: the owner's wish for a dashboard and automatic
confirmations landed under Challenged/Opportunities instead of Confirmed, the
follow-ups did not ask which messaging app is used or what the dashboard must show
first, and sections beyond the template were added. Loading was self-reported by
each session (a "Skills loaded" line), not observed in the tool's log by a person.
The full record is in `step-04-agent-skills/test-record.md`.

### Run 3 - fresh-context matching test (18 Dec 2026)
An independent agent with no memory of this file got only the two skills'
descriptions and one request, and was asked which skill it would load. For this
skill: Inputs 1-3 chose `interview-debrief`; Input 4 chose none. This tests the
descriptions' matching, not your tool's loading.

### Run 4 - actual OpenCode skill loading (18 Dec 2026)
One fresh OpenCode v2.4.2 session started at the fork root (the version confirmed
by a separate `opencode --version` command) advertised this skill in its catalog and
called the real `skill` tool for it - no manual reading of the files. The call
completed and returned the full skill body, with the base directory resolved to
`<fork>\.agents\skills\interview-debrief` (`.agents` wins over `.claude` by
OpenCode's precedence). No retry was needed. This proves tool-level loading in
OpenCode only: Claude Code was NOT tested, and the fixture outputs above were not
re-run by this call. A session started from the parent directory did not advertise
this skill. Raw evidence is in `step-04-agent-skills/test-record.md`.

### Run 5 - SYNTHETIC-001 practice test (18 Dec 2026)
Test ID: SYNTHETIC-001 (a synthetic business interview: retail owner, 2-10
employees). The actual `skill` tool was invoked for `interview-debrief` in a fresh
OpenCode session started at the fork root; it completed and returned a debrief in
the skill's template.

- The synthetic input was clearly identified, and the output keeps the SYNTHETIC
  classification.
- Evidence and assumptions were separated: the two quotes were treated as the only
  participant-backed evidence, the notes' "Opportunities" list as ideas, and
  unsupported items (duplicate entries, a several-day close, outstanding payments,
  wanting software at all) as assumptions.
- Both supplied quotes were preserved: "I spend too much time checking inventory
  manually." and "At month-end, finding all the invoices becomes difficult."
- Missing questions, measurements and independent verification were identified
  (no questions were recorded, no numbers, no verification - so each quote says
  "question: unclear").
- No unsupported demand claim was made: the debrief says the notes are not proof of
  demand.
- Minor feedback: the opening overstates replacement intent (the notes never say
  the owner wants to replace anything), and "fully manual" should be "manual and
  split across tools".
- This is a synthetic practice test, **NOT genuine customer evidence**.

### Run 6 - the eight current fixtures in OpenCode (19 Dec 2026)
The founder ran each input in a fresh OpenCode session at the fork root, where the
real `skill` tool loaded this skill for Inputs 1-3 (the tool call is visible in the
session). Input 4 (the survey CSV) correctly got no skill. Inputs 2 and 3 matched
their Expected lines fully. Input 1 matched except one gap: the follow-ups did not
ask what the dashboard must show first. No description change was needed.

### Run 7 - the eight current fixtures in fresh sessions run by the founder (24 Dec 2026)
The founder ran all eight prompts (the current, real anonymized inputs) in fresh
sessions in his own host and returned the outputs. He did not name the host, so it
is recorded only as "the founder's host". The skill loaded for Inputs 1-3 with its
debrief template (Context, Confirmed, Challenged, Surprised, Ask next time, Evidence
quality, Privacy). Input 4 (survey CSV) correctly did not load: out of scope.

- **Input 1 (INT-11, kiryana owner): matched Expected.** Confirmed quotes the paper
  register, supplier details scattered across WhatsApp, the 30-40 minute daily
  update, the roughly two-day owner-run monthly close and the owner's quote. Challenged:
  daily entry (30-40 min) is not the largest time cost, against the ~2-day close.
  Surprised: the cash mismatch came from one expense not written down, found by
  rechecking sales and expenses; incomplete entries made the owner dig out old
  WhatsApp messages and receipts for the accountant. Ask next time: transactions per
  day (sales, credit, supplier payments), how udhaar is tracked today, willingness to
  keep records digitally, and time spent answering the accountant. Evidence quality:
  thin to moderate - one owner's self-reported account, the 30-40 minutes and about
  two days are estimates not measured, interviewer questions not recorded. Privacy:
  nothing to remove.
- **Input 2 (INT-04): matched Expected.** Confirmed has the records shared, electronic
  sharing already happening, the owner as final approver, employees sharing only with
  permission, personal information removed, the business-only quote, and trust from
  past work plus the accountant explaining what was needed. Challenged: the owner does
  not hand over everything - sharing is selective because of uncertainty about
  personal information in bank statements. Surprised: the new-provider criteria
  (experience, references, confidentiality, document access), the stop triggers (poor
  communication, unauthorized access), and "I want to know exactly who can access my
  documents." Ask next time: whether a written confidentiality agreement would help,
  who by role should have access, what personal information had to be removed, how
  unauthorized access would be detected. Evidence quality: thin to moderate - one
  owner, nothing observed. Privacy: nothing to remove.
- **Input 3 (INT-09): matched Expected.** Confirmed has per-outlet sales sheets
  combined by the owner at month-end, employees recording daily sales with owner
  review, outlet name on receipts and separate expense spreadsheets, sales/expenses/
  cash-deposit comparison, contacting the employee and checking receipts for
  incomplete records, owner checking the final report with the accountant reviewing
  the summary, the new standard spreadsheet format, consistent daily entry, and most
  closing time going to checking deposits and confirming supplier payments.
  Challenged: standardised daily entry has not removed manual reconciliation -
  "Matching bank transactions still requires manual checking." Surprised: daily sales
  now use one standard format while expenses remain in separate spreadsheets per
  outlet. Ask next time: hours at close per outlet per week or month, how often the
  outlets are combined, who approves the final report, and how bank transactions and
  supplier payments are matched today and where that fails. Evidence quality: thin to
  moderate - one owner, closing time not measured, questions not recorded. Privacy:
  nothing to remove.
- **Input 4 (survey CSV): correctly not loaded.**

This is the first host run on the real anonymized fixtures and the first run in a host
other than OpenCode. No description change was needed.

## What the founder must do
- Host trigger tests are done: OpenCode showed tool-level loading in Runs 4-6 (on the
  earlier fixtures), and the founder's own host loaded the skill for Inputs 1-3 and not
  for Input 4 in Run 7 (on the current real fixtures; the host was not named). Run
  again only if the description or skill changes.
- The inputs are real anonymized notes (Inputs 1-3). Never add names or customer details.
- If any input misses or misuses the skill, rewrite the description and re-run all four.
