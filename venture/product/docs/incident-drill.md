# Incident drill: someone else follows the runbook

Template, drafted with my AI (21 Dec 2026). **Not run yet.** One drill with a partner or a friend who
follows only [runbook.md](runbook.md), then the gaps are fixed. Fill the last section only after the
drill, and never write a result you did not run.

## Roles

- **Responder:** `<NAME>` - follows the runbook. May ask a question only where the runbook sends them.
- **Customer:** `<NAME>` - plays a shop owner. Escalates like one: vague at first, then impatient.
- **Recorder:** `<NAME>` - writes down every gap, the time of each step and anything unclear. Does not help.
- **Founder (me):** watches, says nothing, fixes afterwards.

## Rules

- The responder has only `runbook.md`, the product, the logs and the dashboards. No hints from me.
- A secret is never read aloud: the responder says where they would get it and what they would do.
- Stop the drill if a real incident starts, and write that down.
- The scenario is invented and made-up companies only, on staging (`ledger-desk-staging`), never on
  production data.

## The scenario

Write it here before the drill, and make it realistic (a busy week, an awkward hour):

- `<SCENARIO, e.g. the first working day: one company's close is stuck before review while another company's cost per close triples>`
- What the customer knows at the start: `<e.g. "my close is late and I approved nothing">`
- What is actually wrong (only I know this at the start): `<e.g. the coordinator stopped one company; a retry loop is burning budget on another>`

## Setup

- Worker: `ledger-desk-staging`
- Made-up companies: `<COMPANY_A>`, `<COMPANY_B>`
- Start time: `<DATE TIME>`
- Stopwatch ready: `<YES/NO>`

## Timeline (the recorder fills this during the drill)

| Time | What the responder did | What the runbook said to do | What was missing or wrong |
| --- | --- | --- | --- |
|  |  |  |  |

## TO BE FILLED BY THE FOUNDER AFTER RUNNING IT

> Never write a result here you did not run. Replace each `<>`.

- Date and lasted: <>
- Scenario: <>
- Responder / customer / recorder: <>
- Time to find it: <>
- Time to stop it: <>
- Time to fix it: <>
- Time to tell the customer: <>
- The runbook was right about: <>
- The runbook was wrong or missing at: <>
- Questions the responder asked that the runbook could not answer: <>
- Decisions made during the drill: <>
- Runbook fixes made afterwards (with the commit): <>
- Drill repeated on: <>
