# Case Drill 4.5 — Business Processes on Workflows, Queues and Cron Triggers

A small logistics startup runs "DockFlow," an AI worker that handles warehouse receiving. When a truck arrives, the worker must: (1) create a receiving record, (2) wait for a supervisor to confirm the pallet count (can take hours), (3) after confirmation publish an "inventory updated" event to billing and alerts.

They built everything inside one HTTP request handler. To "wait" for supervisor confirmation they poll an external API every 10 seconds in a loop. A nightly cleanup job is also triggered by each request "if it's been a while." When 500 trucks arrived one morning, they fired 500 separate HTTP calls to a billing endpoint directly from the handler.

## Exhibit (design + incident notes)

| Item | Current design |
|---|---|
| Receiving job | One HTTP request runs steps 1-3 in memory |
| Supervisor confirmation | `while` loop polls every 10s until confirmed |
| Billing/alerts event | Direct HTTP POST to billing during request |
| Duplicate delivery | When webhook retries, handler posts billing event again |
| Nightly cleanup | "If lastCleanup > 24h" check inside random requests |
| IDs | Receiving workflow ID = random UUID each attempt |

| Incident | Result |
|---|---|
| Webhook retry after timeout | Two billing events for same truck |
| Server restart during wait | Receiving job lost; no resume |
| 500 trucks morning spike | Billing endpoint overloaded; some posts failed |

Harmless-looking detail: the billing API uses JSON and returned HTTP 200.

## Question

What is wrong, and what should the founder do?

## My diagnosis 

1. What is wrong: The startup runs a long process inside one HTTP request, uses continuous polling instead of a durable Workflow, sends billing events directly instead of through a Queue, uses random workflow IDs, and triggers cleanup through random requests instead of a Cron Trigger.

2. Why it matters: The process can be lost after a restart, retries can create duplicate billing events, and sending hundreds of requests directly can overload billing services. Random IDs also allow duplicate workflows.

3. What should the founder do: Use a Workflow with durable steps and step.waitForEvent for supervisor confirmation. Generate stable workflow IDs so retries reuse the same job. Save outgoing events in an outbox within the same Neon transaction as the receiving update. Use a Queue for billing and alerts, with idempotent consumers that accept each event once. Use a Cron Trigger for nightly cleanup.

4. Which harmless detail did you avoid over-focusing on: The billing API returning JSON and HTTP 200. That does not prove events were delivered exactly once or that the overall process is reliable.