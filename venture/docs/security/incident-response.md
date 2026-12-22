# If data leaks: what Ledger Desk does (draft, 16 Dec 2026)

> The founder's promise (16 Dec 2026, "24 ghantay"): an affected shop hears from us within **24 hours** of us finding a leak. Ledger Desk is one person, so these steps are written for one person. Drafted by the co-founder for the founder to change and adopt; not legal advice. A lawyer should check what the law in each customer's country requires (for example, telling a regulator).

## How we find out

- A shop or a customer tells us (WhatsApp, or feedback in the product).
- A provider tells us. Groq's DPA, section 6: it notifies us "within 72 hours after becoming aware of any Data Breach"; Cloudflare and Neon notify by email.
- Our own checks: the cross-tenant tests in CI, the audit log, and an `npm audit` before each deploy.
- Honest limit: no one watches at night, and Neon console reads are not in the audit log. That is why the promise is 24 hours, not 1.

## The steps

1. **Stop it** (first hour after we know): rotate the leaked secret (Neon password, then `DATABASE_URL` on the Worker; `ADMIN_TOKEN`; `APPROVAL_LINK_SECRET`), or roll the Worker back to the last good version.
2. **Find out what and whose** (same day): which shops, which data, from when to when. Use the audit log, the door's decisions and the Worker logs. Write it down in a private incident note (never in the repo with real details).
3. **Tell the shops** (within 24 hours of finding it): what happened, what data, what we did, what they should do. Plain words, on WhatsApp, to the owner.
4. **Fix the cause** with a failing test first, then the fix, then deploy.
5. **Record it**: an anonymized line in `venture/docs/decision-log.md` and in this file's log below.

## Log

| Date | What | Shops affected | Told within | Fixed by |
| --- | --- | --- | --- | --- |
| 2026-12-16 | Production database password pasted into a chat by the founder (twice that week) | none (no shop on production yet) | n/a | **rotated 16 Dec 2026** after she changed her mind ("badal dete hun passwords"): Neon shows production's owner role changed 15:33 UTC and dev's 15:34 UTC; new `DATABASE_URL` set on `ledger-desk-prod` and `ledger-desk-staging` (checked by the co-founder) |
