# Step 17: Architecture, Scope and CLAUDE.md — Notes

**Done when:** a new session can read the files and know what to build, what to refuse and how the parts fit; the accountant has checked the failure cases; and each pilot customer has given written permission, or been asked for it.

**Status on 2026-12-28:** all files were written on 2026-12-22, before the interviews. The Idea gate has since chosen a service first, and the problem is now money and bills that go missing. So the founder chose a smaller first slice, and scope, spec, architecture and the permission text follow it. Step 16 waits for an API key and stays untagged. The founder's part is done. No accountant has checked the spec, and there is no pilot customer to ask for permission.

## The candidate slices

The step asks the founder to write these. The founder left that to the AI, and then chose number 1 on 2026-12-22, and **number 3 on 2026-12-28**, after the interviews.

| Candidate | What the customer pays for | Leaves out |
| --- | --- | --- |
| 1. The signed monthly close | A finished month | Tax, payroll, paying bills |
| 2. Bank matching only | Fewer unmatched lines | The finished month. Software shops already pay for is adding this |
| 3. Chasing missing bills only | No more reminders from the bookkeeper | Everything after. It may be the better start if step 12 shows that paper is the slow part |

## What was done, and by whom

The AI wrote the architecture, scope, spec, permission request and session files. The step asks the founder to sketch the architecture and write the spec by hand; both files say that didn't happen.

## Checks

- `spec.md` part 1, the first slice, has 15 failure cases, written before any code for it. Part 2, the close, has 17, including all eight the step names.
- `CLAUDE.md` is under 120 lines.
- Each part is marked slice or later, with its step.
- One idea, a cash-flow forecast, was refused by the evidence rule and logged.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Completeness | 9 | Every file the step asks for |
| Correctness | 6 | No accountant has read the spec |
| Founder's judgment | 7 | The founder chose the slice, how a missing bill is found, and the accountant's list. The first sketch is still the AI's |

## Open, and only the founder can do it

- [x] Choose the slice again after the interviews: **3, missing bills only** (on 2026-12-22 it was 1, the signed monthly close)
- [x] Say why: the smallest and most direct for one or two shops, and it works with the accountant instead of repeating their work
- [x] Choose how we learn that a bill is missing: the bank statement and a daily message to the owner
- [x] Choose how often the owner sends the statement: once a week
- [x] Name one thing in `architecture.md` you would draw differently: a screen with the list for the shop's accountant now, and Claude and ChatGPT later
- [ ] The accountant checks the failure cases in `spec.md`. Three answers about missing bills came through the founder on 2026-12-28. They use our own words in places, such as "reported", so whose words they are is still to be confirmed
- [ ] Send the permission request to pilot customers, once there are any
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-28, as the founder reports. Domains of misses: none
- [x] What you would do differently

## What I would do differently

I would make the product small from the start, only the missing-bills slice, as I did after the interviews.

## Reflection

- What I learned: one complete slice, writing architecture decisions down, and getting permission in writing before any pilot data.
- What was hard and how I got past it: depending on WhatsApp, because of Meta's verification. So signed links stay as the backup.
- What I will learn next on my own: a review screen for the accountant, and written permission from pilot customers.
