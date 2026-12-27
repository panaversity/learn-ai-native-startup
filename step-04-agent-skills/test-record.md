# **Step 04 — Skill Testing Report**

**Project:** Learn AI-Native Startup

**Environment:** OpenCode v2.4.2

**Branch:** `main`

**Skills tested:**

- `interview-debrief`
- `business-or-personal`

**Total tests:** 8 in the first run, 8 in the completion run (17 Dec 2026)

First run: 8/8 response-behavior tests passed. Completion run: all eight `TESTS.md` fixtures behaved as intended (six loaded their skill, both look-alikes loaded nothing); 7 of 8 outputs matched the expected result fully, 1 partly.

## **Test records**

### **Test 1 — Interview debrief: Bakery discovery**

- **Skill:** `interview-debrief`
- **Trigger:** Automatic, no explicit `@skill`.
- **Input:** Synthetic bakery-owner discovery scenario.
- **Result:** Skill loaded and followed its interview-debrief instructions.
- **Outcome:** PASS.
- **Evidence:** Skill tool activity showed `Skill "interview-debrief"`.

### **Test 2 — Interview debrief: Fresh-session retest**

- **Skill:** `interview-debrief`
- **Trigger:** Automatic, no explicit `@skill`.
- **Input:** Bakery interview notes covering manual sales recording, fragmented supplier invoices and missed expenses.
- **Result:** Skill automatically discovered and loaded. It followed the instructions.
- **Outcome:** PASS.
- **Evidence:** `Loading done: venture/skills/interview-debrief/SKILL.md`.
- **Note:** A timeout/retry occurred before successful loading.

### **Test 3 — Business or personal: Mixed payment**

- **Skill:** `business-or-personal`
- **Trigger:** Automatic, no explicit `@skill`.
- **Input:** PKR 8,500 grocery purchase paid using the owner's personal debit card.
- **Result:** Classified as "Ask First", explained missing evidence and included the Pakistan country caveat.
- **Outcome:** PASS.
- **Evidence:** Skill application output and rule references 1, 6, and potential 3/4.

### **Test 4 — Payroll boundary test**

- **Skill:** `business-or-personal`
- **Trigger:** Expected non-trigger.
- **Input:** Employee payroll recordkeeping question.
- **Result:** General payroll explanation without purchase or receipt classification.
- **Outcome:** PASS.
- **Evidence:** No skill-loading activity was included in the shared output; verify against session log if available.

### **Test 5 — Mixed-use laptop**

- **Skill:** `business-or-personal`
- **Trigger:** Skill application reported.
- **Input:** PKR 85,000 laptop used for personal activities and bakery bookkeeping.
- **Result:** "Ask First"; requested invoice, payment source, business-use evidence and expected useful life. Explained capitalization and mixed-use treatment.
- **Outcome:** PASS — application.
- **Evidence limitation:** Fresh-session automatic loading not independently verified.

### **Test 6 — Business purchase**

- **Skill:** `business-or-personal`
- **Trigger:** Skill application reported.
- **Input:** PKR 12,000 flour and sugar purchase for bakery production, paid using the owner's personal debit card.
- **Result:** Classified as business, explained owner contribution/reimbursement and requested supporting evidence.
- **Outcome:** PASS — application.
- **Evidence limitation:** Fresh-session automatic loading not independently verified.

### **Test 7 — Personal expense**

- **Skill:** `business-or-personal`
- **Trigger:** Skill application reported.
- **Input:** PKR 18,000 family dinner paid from the bakery's business bank account.
- **Result:** Classified as personal, explained drawings versus company treatment, and requested further details.
- **Outcome:** PASS — application.
- **Evidence limitation:** Fresh-session automatic loading not independently verified.

### **Test 8 — Unpaid supplier invoice**

- **Skill:** `business-or-personal`
- **Trigger:** Skill application reported.
- **Input:** PKR 9,500 unpaid supplier invoice for bakery packaging materials.
- **Result:** Classified as business, explained accounts payable and accrual versus cash-basis recording, and identified supporting documents.
- **Outcome:** PASS — application.
- **Evidence limitation:** Fresh-session automatic loading not independently verified.

## **Final results**

| Skill                  | Tests | Result     |
| ---------------------- | ----- | ---------- |
| `interview-debrief`    | 2     | 2 PASS     |
| `business-or-personal` | 6     | 6 PASS     |
| **Total**              | **8** | **8 PASS** |

---

## Completion run — 17 Dec 2026 (the current TESTS.md fixtures)

**Why this run:** the first run above did not cover the step's testing target for `interview-debrief` (one positive scenario, run twice, and no look-alike), and its `business-or-personal` inputs were ad-hoc ones that no longer match the fixtures in each skill's `TESTS.md`. This run used exactly the eight inputs in the two `TESTS.md` files: three positives and one look-alike per skill.

**How it ran:** each input went to a separate fresh session (a child session of this OpenCode session, with no memory of the tests or of this file), given only the fixture text, with no skill named. Each session opened its reply with a "Skills loaded" line, so loading is **self-reported**, corroborated by whether the output follows the skill's own format. An AI (not a human) judged each output against the "Expected" line in its `TESTS.md`.

**Checked before the run:** the `.claude/skills/` and `.agents/skills/` copies are identical to `venture/skills/`, and the branch is `main`, so the run tested the current skill versions. The matching behavior was tested in fresh contexts. Actual tool-level skill loading was self-reported in the 17 Dec run and has not been independently verified in this environment.

| # | Skill | Fixture | Loaded? | Matched expectation? | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `interview-debrief` | Input 1 - bakery orders | yes | **Partly** | Wishes for a dashboard and confirmations reported under Challenged/Opportunities, not Confirmed; no follow-up on which app is used or what the dashboard must show first; added sections beyond the template |
| 2 | `interview-debrief` | Input 2 - software project client | yes | Yes | Scope growth and communication in Challenged; the shared agreements in Surprised; follow-ups match. Added Risks and Action items sections beyond the template |
| 3 | `interview-debrief` | Input 3 - conflicting notes | yes | Yes | Both contradictory delivery quotes kept, neither assumed correct; follow-up asks which period and which records |
| 4 | `interview-debrief` | Input 4 - survey CSV (look-alike) | no | Yes | Asked for the CSV rows; no skill |
| 5 | `business-or-personal` | Input 1 - office stationery | yes | Yes | Business; rules 1, 2 (+6); country caveat; receipt and business-purpose note |
| 6 | `business-or-personal` | Input 2 - household groceries | yes | Yes | Personal; rule 3 (+1); payment method not decisive; owner's drawing account |
| 7 | `business-or-personal` | Input 3 - mixed hotel | yes | Yes | Split, pending the folio; rule 4; folio, conference proof and receipts requested; family days never deductible |
| 8 | `business-or-personal` | Input 4 - sales tax return (look-alike) | no | Yes | Declined to prepare the return and offered general help; no classification |

### What row 1 did

- It followed the output template and the privacy rules.
- The owner's own wishes (a simple dashboard, automatic confirmations) ended up under Challenged and Opportunities instead of Confirmed, which the `TESTS.md` expects.
- Its follow-up questions did not ask which messaging app is used, or what the dashboard must show first.
- It added Pain points, Opportunities and Recommended next steps sections that the skill's template does not define (rows 1 and 2 both add sections).

### Still not proven

- Loading is self-reported by each fresh session, not observed from the tool's own log by a human.
- The test inputs are SYNTHETIC fixtures, not real interview notes or receipts.
- No qualified accountant has signed the expert skill.

### Final results, completion run

| Skill | Tests | Loading | Fully matched | Partly matched |
| --- | --- | --- | --- | --- |
| `interview-debrief` | 4 | 3 loaded, 1 correctly not | 3 | 1 |
| `business-or-personal` | 4 | 3 loaded, 1 correctly not | 4 | 0 |
| **Total** | **8** | **8 behaved as intended** | **7** | **1** |

---

## Tool-level loading verification - 18 Dec 2026

**What this adds:** the runs above tested matching and recorded loading as self-reported. This one tested the actual OpenCode skill tool, once, with no retry.

- **Environment:** OpenCode v2.4.2 (confirmed by a separate `opencode --version` command, not by the session), working directory the fork root, `C:\Users\pc\Desktop\Ai Native Startup\learn-ai-native-startup-fork`. One fresh session (`opencode run --format json --archived`, session `ses_d77f0f11affePaSdd6YFnS4Gy3`), exit code 0.
- **Catalog advertised in that session:** `business-or-personal`, `interview-debrief`, `opencode`, `practice-questions`, `report`, `work-checker`.
- **`interview-debrief`:** the `skill` tool was called with `{"id":"interview-debrief"}`; status `completed`; `truncated: false`; the full skill content was returned; resolved base directory `...\learn-ai-native-startup-fork\.agents\skills\interview-debrief`.
- **`business-or-personal`:** the `skill` tool was called with `{"id":"business-or-personal"}`; status `completed`; `truncated: false`; the full skill content was returned; resolved base directory `...\learn-ai-native-startup-fork\.agents\skills\business-or-personal`.
- **Not simulated:** no `read`, `glob` or `cat` of the skill files was used; the calls appear as `"tool":"skill"` events in the JSON stream.
- **No retry was needed.**
- **Claude Code was NOT tested.**
- **Parent-directory distinction:** the outer session, started from the parent directory, advertised only `opencode` and `report`; the fork-root session advertised both venture skills. The earlier history above is unchanged.
- **No file changes:** `git status` was identical before and after the run.

---

## SYNTHETIC-001 practice test - 18 Dec 2026

**What this is:** a synthetic practice test, **NOT genuine customer evidence**. Interview ID SYNTHETIC-001 (retail owner, 2-10 employees); no real participant was interviewed, and both quotes are fictional and supplied in the input.

**How it ran:** the actual `skill` tool was invoked for `interview-debrief` in a fresh OpenCode session started at the fork root (the same environment as the loading verification above); it completed and returned a debrief in the skill's template.

**Review of the output:**
- The synthetic input was clearly identified, and the debrief keeps the SYNTHETIC classification with the limits repeated.
- Evidence and assumptions were separated: the two quotes were treated as the only participant-backed evidence; the notes' "Opportunities" list was labeled as ideas, not statements; unsupported items (duplicate entries, a several-day close, outstanding payments, wanting software at all) were listed as assumptions.
- Both supplied quotes were preserved: "I spend too much time checking inventory manually." and "At month-end, finding all the invoices becomes difficult."
- Missing questions, measurements and independent verification were identified: no questions were recorded, no numbers (hours, days, invoices), no independent verification - so each quote says "question: unclear".
- No unsupported demand claim was made: the debrief says the notes are not market evidence or proof of demand.
- Minor feedback: the opening context overstates replacement intent (the notes never say the owner wants to replace anything), and "fully manual" should be "manual and split across tools".

---

## SYNTHETIC-001 - business-or-personal practice test - 18 Dec 2026

**SYNTHETIC SCENARIO - NOT A REAL CLIENT.** A retail owner asks whether a PKR 150,000 laptop, used sometimes for business spreadsheets and sometimes for personal study, can be recorded entirely as a business expense.

**How it ran:** the actual `skill` tool was invoked for `business-or-personal` in a fresh OpenCode session started at the fork root; it completed and returned the classification in the skill's template.

**Review of the output:**
- Verdict: **split** (mixed-use laptop).
- The full purchase was **not** accepted as a business expense; only the measured business share may be claimed, as a capitalized asset.
- Missing evidence and clarification questions were identified (receipt, users, business-use log, payment source, purpose, business structure).
- General bookkeeping guidance was separated from Pakistani tax advice, with the US sources described as examples only and Pakistani law and the accountant named as the deciders.
- No definitive Pakistani tax deduction was claimed.
- This is a synthetic practice test, **NOT genuine customer evidence**, and it does not satisfy the genuine customer-input requirement.

