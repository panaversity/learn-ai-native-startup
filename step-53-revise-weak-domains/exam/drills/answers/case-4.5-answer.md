# Sealed Answer — Case 4.5

## Flaw (objective 4.5)

Wrong primitives and non-durable process design. A long, ordered job with a human wait is implemented as an in-memory request loop (polling) instead of a Workflow. Many independent downstream notifications are sent directly instead of via a Queue. Scheduled cleanup is triggered ad hoc from requests instead of a Cron Trigger. Events are not written to an outbox in the same transaction as the business change, and duplicates are not accepted once. Workflow IDs are random, so retries create duplicate jobs.

## Why it matters

Polling in a request wastes resources and is lost on restart. Direct fan-out overloads downstream systems and duplicates on retries. Missing outbox/once-only handling causes double billing/events. Random IDs break idempotent job start. Ad hoc cleanup is unreliable.

## Fix

- Use a **Workflow** for one receiving job with ordered steps and long waits; wait with `step.waitForEvent` (or durable wait) for supervisor confirmation.
- Start workflow with a **stable ID** built from company/site + receiving record/period (e.g., `company:<id>:receiving:<truckId/date>` style), so retries return the same job.
- Write the outbound event to an **outbox** in the same Neon transaction as the receiving-state change; a consumer delivers it.
- Use a **Queue** for many independent delivery pieces (billing, alerts) and make consumers idempotent (accept each event once).
- Use a **Cron Trigger** for nightly cleanup.
- Hold budget/locks/stop switch in a coordinator Durable Object where needed.

## Harmless detail

Billing API returning JSON/HTTP 200 is irrelevant; the design lacks durable wait, stable IDs, outbox/once-only delivery, and proper primitives.

## Step/key concept reference

Step 19 (Workflows/Queues/Cron): Workflow for ordered long job + waitForEvent; stable ID; outbox in same transaction; Queue for independent work; Cron for schedule; accept events once.
