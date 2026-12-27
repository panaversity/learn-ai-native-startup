# Internal workers and their role contracts

> **A template.** You choose the two workers and write their role contracts. Every
> `TO CONFIRM (founder)` is yours. The code checks the contract you write; it never
> writes it for you.

## How the code and this document fit together

`venture/product/src/internal/worker.ts` enforces a role contract; it does not
decide one:

- `mayDoAlone` lists the actions a worker may take with no person.
- `mustEscalate` lists the reason codes that always stop it for a person, even when
  the action is allowed.
- `escalation.steps` names who gets the case (by role), how (channel), and how fast
  (minutes). The first step is who gets it; later steps are fallbacks.
- A case that leaves the contract is handed over with the reason recorded. If no
  target is named, the dispatcher refuses and does nothing (fail closed).
- The internal tenant is your own company, from the caller. No worker input carries
  a company id.

The real approval channel is your platform's approval mechanism (a signed link to
the named role). The code defines the hand-off; the channel delivers it.

Rules for every contract you write:

- Name a **role**, never a person: "the finance reviewer", not a name, email or phone.
- State a **time** the role must answer in, and a **fallback** for when it does not.
- Nothing outside the contract happens without a person. When in doubt, escalate.
- A worker never approves its own escalation, and never records an approval.

## The two workers (you choose)

| # | Worker | The operation it takes over | Why this one first |
| --- | --- | --- | --- |
| 1 | TO CONFIRM (founder) | TO CONFIRM (founder) | TO CONFIRM (founder) |
| 2 | TO CONFIRM (founder) | TO CONFIRM (founder) | TO CONFIRM (founder) |

## Role contract: worker 1

- Worker id and name: TO CONFIRM (founder)
- Job, in one sentence: TO CONFIRM (founder)
- Tools it may use: TO CONFIRM (founder)
- It may do alone: TO CONFIRM (founder)
- It must escalate: TO CONFIRM (founder)
- Escalation path, first step: role TO CONFIRM (founder), channel TO CONFIRM (founder), within TO CONFIRM (founder) minutes
- Fallback step, if the first does not answer: TO CONFIRM (founder)
- What happens to the case while it waits: TO CONFIRM (founder)
- What it records as evidence: TO CONFIRM (founder)
- What it must never do, even inside the contract: TO CONFIRM (founder)

## Role contract: worker 2

- Worker id and name: TO CONFIRM (founder)
- Job, in one sentence: TO CONFIRM (founder)
- Tools it may use: TO CONFIRM (founder)
- It may do alone: TO CONFIRM (founder)
- It must escalate: TO CONFIRM (founder)
- Escalation path, first step: role TO CONFIRM (founder), channel TO CONFIRM (founder), within TO CONFIRM (founder) minutes
- Fallback step, if the first does not answer: TO CONFIRM (founder)
- What happens to the case while it waits: TO CONFIRM (founder)
- What it records as evidence: TO CONFIRM (founder)
- What it must never do, even inside the contract: TO CONFIRM (founder)

## Registration in the control plane

- Internal tenant: our own company. Name and id in the control plane: TO CONFIRM (founder)
- Worker 1 registered, version: TO CONFIRM (founder)
- Worker 2 registered, version: TO CONFIRM (founder)
- Who may suspend or retire each one: TO CONFIRM (founder)
- Where the escalations land: TO CONFIRM (founder)

## Done when

- [ ] Two workers, each with a job, tools, may-do-alone, must-escalate, a named role, a channel and a time.
- [ ] Each escalation reaches the named role within the stated time in a test with recorded answers.
- [ ] Each contract has a test for a case inside it and a case outside it.
- [ ] No contract field contains a person's name, email or phone: roles only.
- [ ] I have filled and confirmed every `TO CONFIRM (founder)` in this file.
