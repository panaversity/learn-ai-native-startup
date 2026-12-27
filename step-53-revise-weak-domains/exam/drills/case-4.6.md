# Case Drill 4.6 — The Three Governed Records

A startup builds "PermitPilot," an AI worker for construction permit consultants. The worker reads city rules, tracks each permit application, and submits filings to a city portal.

Current design:
- City rule PDFs are uploaded by anyone on the team; the worker uses the latest upload immediately.
- Case notes are stored in one Google Doc per client that staff edit directly ("we just fix mistakes in place").
- When the portal times out after a "submit permit" click, the worker retries automatically and marks the permit "submitted successfully" because "the request probably went through."
- The worker decides which filing fee rule applies and submits without recording who approved the rule or which evidence it used.

## Exhibit (operator note)

| Situation | What happened |
|---|---|
| New intern uploaded outdated fee table | Worker applied old fee rule same day |
| Staff corrected a wrong address in case doc | Old address disappeared; no history of who changed it |
| Portal timeout on submission | Worker retried twice, marked "submitted"; city later shows no filing |
| Audit question | Team cannot show which rule version justified the filing |

Harmless-looking detail: the Google Doc looked neat after edits.

## Question

What is wrong, and what should the founder do?

## My diagnosis 

- What is wrong: The system has no controlled rule versions, no case-change history, assumes a timed-out submission succeeded, and doesn't record approval evidence.
- Why it matters: Clients may receive incorrect filings, submissions may be missing, and the company cannot prove which rules or approvals justified a decision.
- What should the founder do: Use approved, versioned rules; keep an append-only case history; reconcile uncertain portal outcomes before retrying; and record the approver, rule version, and supporting evidence for every filing.
- Which harmless detail did you avoid over-focusing on: The Google Doc looking neat after edits.
