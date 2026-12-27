# Privacy notice (pilot draft)

Drafted with AI on 20 Dec 2026 and updated 26 Dec 2026 from `venture/docs/data-permission.md` and `venture/docs/security-review.md`. Plain words, not legal advice. **A lawyer should read this before real customer data arrives.**

This notice is for a small pilot of Ledger Desk. It explains, in plain words, what data we handle, why, where it goes, and what you can ask us to do.

## What we collect and why

| What we collect | Why we collect it | Where it is kept |
| --- | --- | --- |
| Your books: accounts, transactions, bank lines, entries, close status | To keep your books and do the monthly close you asked for | Our database (Neon/Postgres), kept separate for each company |
| Receipts and documents you send (photos, PDFs, statements) | To record expenses and keep evidence for the books | Our file storage (Cloudflare R2) under your company’s own area; a file fingerprint/reference in the database |
| Messages you send (chat/WhatsApp) and the worker’s replies | To understand what you asked for and answer you | Your company’s conversation record (Cloudflare Durable Object) and case-file records when something matters to the books |
| Answers you give to questions, and review decisions | To record how the close was done and who decided | Your case file and decision/approval records in the database (kept as an audit record) |
| Who approved what, and when | To prove a real person approved an important action | Approval and audit records in the database |
| Sign-in and company membership details (name/email/role/phone link where used) | To know who is allowed to see or do something for your company | Sign-in/membership records in the database (Better Auth / our tenant records) |
| Usage and service records (job id, tool/action, timing, model/cost counts, errors) | To run the service, measure cost, and fix problems | Service logs and usage records; we do not mean to store message contents in logs |

We do not ask for more than the work needs. We do not put your real customer data in a public code repository. Tests use made-up data.

## Who can see it

- **People in your company**, but only by role (owner, reviewer, viewer). The person’s company and role are checked by the system, not taken from a message or document.
- **The reviewer you name** for a close.
- **Our small team** (founder/operators), only when needed to run or support the pilot.
- **Service providers we use to run Ledger Desk**. They may see or process data only as needed to provide their service.

We do **not** sell your data. We do **not** share one customer’s books with another customer. We design the system so one company’s data is kept apart from another company’s data.

## Which model providers see it, and under what terms

When the AI worker reads a document or answers a question, some text/data may be sent to a model provider through our AI gateway/setup. We send only what the job needs.

**Provider list (TO FILL IN / CONFIRM before pilot):**
- Cloudflare (Workers/Workflows/Durable Objects/R2/runtime/logging/AI Gateway, as used) — purpose: run the service; data processed: requests, files, service data as needed; terms/retention/settings: ______
- Neon (Postgres database) — purpose: store books and records; data stored: business records listed above; terms/retention/backups: ______
- AI model provider(s) actually used in pilot (confirm which one(s): OpenAI / Anthropic / Google / OpenRouter / other): purpose: model responses; data sent: prompts, document text, tool results needed for the task; training opt-out / zero-data-retention / business terms: ______ (must be confirmed in writing before pilot)
- WhatsApp/Meta (only if WhatsApp is used): purpose: message delivery; data processed: phone number/message/media metadata/content handled by WhatsApp; terms/retention: ______
- Other provider (email/SMS/bank feed/storage, if used): ______

**Important:** model-provider terms and settings are not final until the founder confirms them. Before real customer data is used, we will confirm which provider is used, what they keep, and whether training/retention is turned off under the terms we choose.

## How we protect it (plain summary)

- Your company is identified from sign-in/membership, not from what someone types.
- The system checks role and permission in code before important actions.
- A close/payment approval must be done by a real signed-in person (not by a chat reply).
- We keep audit records for important actions.
- We know there are still security risks (see `venture/docs/security-review.md`). Some fixes were made on 26 Dec 2026, but the review is not fully signed off and a human security review / Promptfoo red-team run is still pending.

## How long we keep it

**Provisional founder decision (2026-12-27), pending review/confirmation by a qualified lawyer and tax adviser. Not legal advice.**

- **Active account data (books, receipts, messages/case records, company data):** retained until account deletion or contract termination.
- **Deletion requests:** completed within 30 days of a verified request (we will tell you what was deleted and what, if anything, must be kept).
- **Backups:** deleted data is purged from backups within 35 days (subject to provider backup schedules; confirm before real customer data arrives).
- **Audit and operational logs:** retained for 180 days. Security/audit events may be retained for up to 1 year when needed for an investigation.
- **Invoices, payment, and tax records:** retained for 7 years, subject to applicable legal and accounting requirements.
- **Usage/service logs:** kept for troubleshooting and cost tracking, then deleted or summarized (default 12 months, then aggregated/summarized without personal detail where possible, unless needed for a documented investigation/hold).

**Legal holds / exceptions:** if a legal, tax, accounting, contractual, dispute, or security-investigation hold applies, we keep only the minimum required records until the hold is lifted and document the reason/scope/end date. Personal content not required by the hold is still erased where possible. Provider backup/log retention settings must be confirmed in writing before pilot.
## How to get your data deleted

Write to us and ask for deletion. We will:
- delete your company’s data from the stores we control where deletion is possible;
- tell you what was deleted;
- tell you what we must keep (for example audit/book records required by law or an agreed retention rule) and why;
- verify the deletion we performed.

Deletion details are described in `venture/product/docs/deletion.md` and the deletion proof script/workflow. Some deletion coverage is still being completed (see security review finding R9), so before real customer data arrives we will confirm the full deletion path.

**Privacy/deletion request contact (TO FILL IN before pilot):** ______  
**Who answers (role/name):** ______  
**Response time target:** ______

## Your choices

You can ask to:
- see your data;
- correct wrong data;
- delete your data;
- know which providers were used for the pilot;
- stop using the pilot.

## Contact

**Contact for privacy questions/requests (TO FILL IN before pilot):** ______

_This is a plain-language draft, not legal advice. A lawyer should read this before real customer data arrives._
