# Support playbook

Drafted with my AI (22 Dec 2026). These are the support commitments I intend to make; they become
real when I can keep them with the people and workers I have. Step 42's bug triage will refine the
severity rules - this playbook defines the levels until it exists.

## Channels

| Channel | For | Who answers |
| --- | --- | --- |
| `support@` email (a real address, set before any customer) | Everything; the channel of record | Me, drafted by my AI worker |
| In-app feedback from the review screen | A wrong answer, a confusing screen | Me, with the conversation attached |
| The signed approval link's page | A stuck approval | Me, fastest route |
| A named contact for enterprise accounts | Escalations under contract | Me, direct |

No support over WhatsApp or any chat until the channel in step 20 exists and is verified: a chat
message could otherwise approve work, which the product must never allow.

## Hours

- **Business hours:** Monday to Friday, two blocks a day, TO CONFIRM against the time zone I
  register the company in.
- **Outside hours:** best effort; only a Sev 1 gets a page.
- Holidays follow my country's public calendar, the same list the service-level evaluator takes.

## Severity levels

| Level | Definition | Examples | First response target | Workaround target | Resolution target |
| --- | --- | --- | --- | --- | --- |
| **Sev 1** | Work is stopped or data is at risk, for a customer or all customers | The door posts twice; a cross-tenant read; the close cannot start; a leaked key | 1 business hour | 4 business hours | Updates every business day until fixed |
| **Sev 2** | A main job is wrong or blocked, but other work continues | A wrong total in one report; an approval link expired wrongly; one tool refuses valid input | 1 business day | 3 business days | 10 business days |
| **Sev 3** | Something is broken or awkward with a workaround | A screen mis-sorts; a confusing error message; a slow close | 2 business days | - | The next release |
| **Sev 4** | A request, a question or a small improvement | "Can the report show June?" | 3 business days | - | Triaged into the backlog or the answer given |

A security report is Sev 1 by default, including one about a possible leak.

## What counts as a report

The customer's words, the company (from their sign-in, never from the message), the time, and what
they were doing. I never ask for a password, a key or card details, and I never take them from a
message.

## The loop

1. **Acknowledge** with the severity I assign and why (a customer may disagree; the higher level wins
   until we agree).
2. **Reproduce** in a sandbox company, never in another customer's data.
3. **Fix, with a test that failed first**, on a branch. The founder reviews and merges; the AI never
   commits.
4. **Tell the customer** what changed, in plain words, and what to re-check.
5. **A postmortem for every Sev 1** in `venture/docs/operations/` (blameless, with the timeline from
   the correlation id), and a runbook entry if the symptom was new.

## Escalation

- Sev 1 unanswered in 1 business hour: stop all other work.
- A fix that touches the door, roles, RLS or money: a second review before deploy, always.
- A suspected data leak: stop the affected workflow with its stop switch (runbook), tell the affected
  company within the notification times chosen (incident policy, to write), and keep the evidence.

## What I do not promise

- No 24/7 support at this size; an enterprise contract that needs it buys it explicitly.
- No resolution time for a Sev 1: a fix is honest work, not a stopwatch; the update cadence is the
  promise.
- No support for a customer's own device or internet.

## How I keep the promises honest

The step 35 service-level evaluator measures closes, approvals and cost. Support times are measured
from the shared mailbox and this playbook is revised when I miss a target twice in a month. Targets
move down only with a reason in the decision log.
