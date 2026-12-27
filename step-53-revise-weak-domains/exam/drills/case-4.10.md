# Case Drill 4.10 — Long Work and Confirmations in the Chat

A startup's MCP chat assistant can "close payroll month" (irreversible: pays contractors). The action takes 8 minutes.

Design:
- The chat tool blocks until payroll finishes.
- Before running, the model asks "Are you sure?" and if user says "yes" in chat text, it proceeds.
- The confirmation is not tied to user, company, or exact action arguments.
- Any webhook event is broadcast to all connected clients.
- When the action finally runs, it uses the role from the original message without re-checking.

## Exhibit
| Event | Result |
|---|---|
| User starts close | Chat times out |
| Another person types "yes" later in same channel | Payroll runs |
| Args changed by follow-up prompt | Original amount replaced |
| Admin removed before run | Action still executed |
| Event stream | Client sees other company's events |

Harmless-looking detail: the assistant used polite confirmation language.

## Question
What is wrong, and what should the founder do?

## My diagnosis 
. What is wrong?
- Blocking chat request: An eight-minute payroll operation is too long for a normal chat request. It can time out before completion.
- Text-based confirmation: A plain "yes" is not reliable authorization. Another person could type it.
- Unbound confirmation: Confirmation is not tied to the verified user, company, exact action, or payment arguments.
- Broadcast events: Events are sent to every connected client, exposing other companies' information.
- Stale authorization: The system uses the original role without checking whether the user's permissions have changed.
2. Why does it matter?
- Payroll may execute accidentally or without proper authorization.
- Changed arguments could result in unintended payments.
- A user whose admin permissions were revoked could still execute payroll.
- Chat timeouts create uncertainty about whether the operation completed.
- Company information and payroll events could leak across tenants.
3. What should the founder do?
1. Use durable background execution: Start a durable Workflow or background job. Return a job ID immediately and let the client check its status.
2. Require explicit confirmation: Generate a single-use confirmation token tied to:
   - Verified user identity.
   - Verified company identity.
   - Exact payroll action.
   - Exact payment arguments or their immutable hash.
   - Expiration time.
3. Prevent argument changes: If payroll arguments change, invalidate the old confirmation and require a new one.
4. Recheck authorization: Verify the user's current role and permissions immediately before executing payroll.
5. Scope event delivery: Send status updates only to authorized users within the relevant company.
6. Handle uncertain outcomes: Track execution state durably and reconcile payment-provider outcomes before retrying. Do not assume a timeout means payroll failed.
4. What is the harmless-looking detail?

Polite confirmation language such as "Are you sure?" sounds safe, but it is not a security control.

A real confirmation must prove who approved what, for which company, and with which exact arguments