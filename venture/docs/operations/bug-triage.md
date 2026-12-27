# Bug triage: from a report to severity, owner and response time

Template prepared with my AI, 21 Dec 2026. **The tree is a draft I confirm; the first rule is not a
draft.** The response times below are **CONFIRMED as proposed on 22 Dec 2026** (founder).

Cross-tenant check: the existing suite is `test/cross-tenant/` and it must keep passing; a
cross-tenant leak of data, memory or a lesson fails the step, not just the bug.

## The rule above the tree

**A cross-tenant leak is always the top severity (S1).** That means any report where one company
can see, change, be sent or infer another company's data - one row or a thousand, a mistake by the
customer or not, already fixed or not. It is S1 on the report alone, before investigation, and it
stays S1 until the founder says the harm is closed in writing.

## The tree (in this order; the first match wins)

1. **Can one company reach another company's data, memory, files or answers?** -> **S1**
2. **Can it lose or move money wrongly, sign a close wrongly, delete data, or take production down for everyone?** -> **S1**
3. **Is a customer blocked - no workaround - or is an approval waiting over a day?** -> **S2**
4. **Is the result wrong but correctable, or slow, with a workaround?** -> **S3**
5. **Is it cosmetic, a doc, or a question?** -> **S4**
6. **Is it a request for something new?** -> Not a bug: the scope's evidence rule and the list, with the date and who asked.

When the tree gives two answers, the higher severity wins. When it gives none, it is S3 until someone can show which rule applies.

## Severity, owner and response

| Severity | Examples | Owner | First response | Updates | Fix target |
| --- | --- | --- | --- | --- | --- |
| **S1** | Cross-tenant leak; breach; data loss; money moved wrongly; production down; a wrong close signed | Founder decides; AI developer investigates and writes the failing test first; the human reviewer if it is a domain rule | **Immediately, any hour** (confirmed 22 Dec 2026) | **Hourly** until the harm is stopped | Stop the harm first (disable the path), then fix and postmortem |
| **S2** | One customer blocked; approval stuck; a close late with no reason; cost runaway | AI developer; founder decides priority | **Same working day** (confirmed 22 Dec 2026) | **Daily** | This sprint |
| **S3** | Wrong but correctable; slow; one screen wrong | AI developer | **Two working days** (confirmed 22 Dec 2026) | **At the sprint review** | Within two sprints |
| **S4** | Cosmetic; docs; a question | Whoever is on the backlog | **Next weekly review** (confirmed 22 Dec 2026) | - | When it fits |

The times are my promise to my customers and to myself: the founder confirms them, and they go in
the contract of success only when a customer agrees to them.

## Who owns what

- **The founder** owns S1 decisions, customer communication, and anything that spends money or changes a promise.
- **The AI developer** owns the reproduction, the failing test, the fix, and the evidence that the cross-tenant suite still passes.
- **The human reviewer (accountant)** owns a domain rule change: a corrected close is signed by them, never by a worker.
- **A worker** handles what is inside its rules; anything outside them escalates to the named person by the agreed path and records why. It never decides a refund above its limit, never refuses-and-closes in place of a person, and never asks the customer to decide.

## The record (one per report)

| Date | Report (anonymized, no customer data) | Severity | Why this severity | Owner | First response | Fixed | Postmortem? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | |

The record stays in the private tracker; nothing with a customer's data is written in this repo.

## What triage must not do

- Put a bug first because a large customer reported it: impact decides, not the size of the name.
- Let the founder review every bug before anyone acts: that is the bottleneck this step removes.
- Ask the customer to choose the severity or the fix.
- Close as "cannot reproduce" without saying what was tried and where.
- Let a worker approve beyond its limit, or retry a side effect blindly (an unfinished claim is OUTCOME_UNKNOWN, settled by reconciliation).
- Put a real person's details or a customer's records in the ticket.
