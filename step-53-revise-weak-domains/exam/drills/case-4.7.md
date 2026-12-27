# Case Drill 4.7 — Multi-Tenant Data on Neon and Better Auth

A startup builds "ClinicDesk," an AI assistant for dental clinics. Each clinic is a company. They use one Neon database and one Cloudflare Worker.

Current design:
- Login is custom (no Better Auth). The API takes `company_id` from the request body so "the model can pick the right clinic."
- Database queries run as the table owner role. There is no row-level security.
- The Durable Object name is `chat-${request.body.threadId}`.
- Files are stored in one R2 prefix `uploads/` with random filenames.
- Logs include full prompts and patient notes.

## Exhibit

| Test | Result |
|---|---|
| User from Clinic A sends `company_id=clinic-b` | API returns Clinic B appointments |
| SQL role check | app role = table owner, bypasses RLS |
| DO naming | Two clinics can pick same threadId and hit same object |
| R2 path | `uploads/abc.pdf` (no company prefix) |
| Log sample | contains patient name + note text |

Harmless-looking detail: the UI hides the company picker.

## Question

What is wrong, and what should the founder do?

## My diagnosis 

11. What is wrong?
- Untrusted company identity: The API trusts company_id from the request body. A user can change it to another clinic's ID.
- Weak authentication: Custom login does not provide a properly established, verified identity and session system.
- Database privilege failure: Queries run as the table owner, which bypasses RLS. There is no effective database-level tenant isolation.
- Unsafe Durable Object naming: chat-${threadId} does not include the verified company identity. Two clinics can collide on the same object.
- Shared R2 storage: Files use one shared uploads/ prefix, with no tenant boundary in the object path or access checks.
- Sensitive logging: Full prompts and patient notes expose confidential patient information in logs.
2. Why does it matter?

Clinic A users may access Clinic B's appointments, conversations, and files. Patient information can also leak through logs. This creates serious privacy, security, and trust risks.

3. What should the founder do?
- Use Better Auth or another secure authentication system. Establish the clinic/company identity from the verified session and server-side membership—not from model arguments or request-body values.
- Enforce tenant isolation in Neon using RLS and a restricted application role that is not the table owner and cannot bypass RLS.
- Include the verified tenant identity in Durable Object names, for example clinic-${verifiedCompanyId}-chat-${threadId}.
- Store files under tenant-specific R2 paths, such as companies/{verifiedCompanyId}/uploads/, and enforce authorization on every upload and download.
- Minimize and redact logs. Avoid recording patient notes, full prompts, or other sensitive information unless strictly necessary and appropriately protected.
4. What is the harmless-looking detail?

Hiding the company picker in the UI only changes what users see. It does not prevent someone from modifying an API request or accessing another clinic's data.