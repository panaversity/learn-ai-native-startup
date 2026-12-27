# Case Drill 4.4 — Durable Workers on Pi Durable and Durable Objects

A two-person startup runs "ShiftNote," an AI worker that helps clinic managers hand off shift summaries. Each clinic gets one chat thread where the manager can ask the worker to "send the handoff to the on-call doctor" (an SMS action) and "mark handoff complete."

They deployed one Cloudflare Worker with in-memory state. During a busy evening, two managers in the same clinic pressed "send handoff" twice because the first try looked stuck. The worker also restarted mid-run after a platform eviction.

## Exhibit (incident log)

| Time | Event | Result |
|---|---|---|
| 18:02:10 | Manager A clicks "send handoff" (handoff_id=H-77) | Worker starts SMS call |
| 18:02:11 | Manager A clicks again (same handoff) | Second worker run starts |
| 18:02:12 | First run sends SMS to on-call doctor | SMS delivered |
| 18:02:13 | Worker instance evicted/restarted | In-memory "already sent" flag lost |
| 18:02:14 | Second run sends SMS again | SMS delivered again |
| 18:02:20 | Manager B (same clinic) asks "mark handoff complete" | Request handled while another handoff action still running; status ends as "complete" but SMS confirmation note missing |

Harmless-looking detail: the SMS provider dashboard was briefly slow to refresh.

## Question

What is wrong, and what should the founder do?

## My diagnosis 

- What is wrong: The Worker uses temporary in-memory state to track whether an SMS has already been sent. Duplicate requests can start separate runs, and a restart loses that temporary record. The handoff actions can also overlap without proper coordination.
- Why it matters: The doctor may receive duplicate messages, and the handoff record can show "complete" even though its confirmation note is missing. This makes the system unreliable and can confuse clinic staff.
- What should the founder do: Use durable, persistent state for each handoff, with a unique handoff ID and an idempotency mechanism to prevent duplicate SMS actions. Coordinate concurrent actions for the same handoff, persist progress and results, and make completion depend on the required steps and confirmation being recorded.
- Which harmless detail did you avoid over-focusing on: The SMS provider dashboard being slow to refresh. The incident log already confirms that two SMS messages were delivered.
