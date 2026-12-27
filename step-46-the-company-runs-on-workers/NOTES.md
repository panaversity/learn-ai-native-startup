# Step 46: The Company Runs on Workers

**Done when (draft written with my AI from the step README - confirm or rewrite in your own words):** `bottleneck-map.md` lists every workflow, decision and approval still routed through me, at least two of my own operations run as AI Workers registered in the control plane in my internal tenant with role contracts enforced in code and escalation tests from recorded answers, and `week-away.md` records a real five-working-day absence with who was reachable for what, what stalled and the fix for each.

## Practice questions

Practice: 10 of 10 (1 D, 2 A C, 3 B, 4 D, 5 A, 6 B, 7 C, 8 B, 9 C, 10 D)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## Reflection

1. I learned how a company can use AI workers to handle internal workflows. Bottleneck mapping, internal tenants, role contracts, and planning for a week away help founders understand whether their operations can function without depending on them for every decision.
2. The challenging part was understanding how to distribute responsibilities between people and AI workers. I approached it by focusing on clear roles, defined permissions, and measurable responsibilities.
3. I will explore multi-agent workflows, internal AI automation, role-based permissions, and operational independence.

## Build: the agent side (21 Dec 2026)

Built in code with fakes: no model key, no paid call, no deploy, no git.

**What was built**

- `venture/product/src/internal/worker.ts`: an internal worker's role contract (job, what it may do alone, what it must escalate, and the escalation path with a role, a channel and a time), the dispatcher that checks the contract in code against a recorded model answer, the escalation record with its due time, and a queue that runs the next case for the caller's company. A case that leaves the contract goes to the named role with the reason recorded; a worker with no escalation target refuses; the company always comes from the caller, never from the case.
- `venture/product/test/internal/worker.test.ts`: seven behavioural tests with recorded answers: a case inside the contract runs; a case outside it escalates to the named role with the reason; an action outside the contract escalates even when the model calls it routine; an unreadable answer (one carrying a company id) escalates instead of running; a worker with no escalation target refuses and leaves the case queued; a case carrying a company id is refused; and one company's queue is never another's.
- `venture/docs/operations/bottleneck-map.md`, `internal-workers.md` and `week-away.md`: templates only, with `TO CONFIRM (founder)` wherever the founder decides.

**Checks (run on 21 Dec 2026)**

- `npx vitest run test/internal`: 1 file, 7 tests passed.
- `.\node_modules\.bin\tsc --noEmit`: no errors.

**TO CONFIRM (founder)**

- The two operations to hand to workers, and why those two (bottleneck-map.md).
- Each worker's job, tools, may-do-alone list, must-escalate list, escalation role, channel, time and fallback (internal-workers.md).
- The internal tenant's name and id in the control plane, and who may suspend or retire a worker.
- The dates of the week away, and who is reachable for what.

**What is left**

- The founder's role contracts, written by the founder: the code enforces them, it does not write them.
- Registering the internal tenant and the two workers in the control plane, and wiring escalations to the real approval channel in deploy.
- The real week away, and its log in week-away.md.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would pick the two operations and write the role contracts myself before the dispatcher is built, because the code enforces a contract but does not write one. I would register the internal tenant and the two workers in the control plane and wire escalations to the real approval channel, since everything so far runs with fakes and no deploy. Then I would take the real week away and log it in `week-away.md`, which is the only way to know the company runs without me.
