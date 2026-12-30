# Onboarding a pilot shop (step 26)

> Draft by the co-founder, 14 Dec 2026, from what is built. The founder checks every step against what she really does. The 5-day pilot runs **by hand** (her "18a"): owners write to her WhatsApp, and she or the partner enters what they send. Path B below is ready for when the shop moves onto Ledger Desk's own number.

## Path A: the 5-day pilot, by hand (today)

1. **Permission.** Send the message in `data-permission.md`. Wait for a written "haan" and record it, redacted, in that file's Replies table. All 5 are done (13 Dec).
2. **Contract of success.** Agree the one-page `contract-of-success.md` with the owner, and keep the written reply.
3. **Opening balances (optional, her "11a").** If the owner shares earlier records, write them as `name,amount` (customer's first name only) and import them through the door. Preview first, then confirm the same file: `POST /api/v1/import/opening-balances`. These rows are keyed `opening:` and never count in the pilot numbers.
4. **First entry.** The owner sends an udhaar or repayment on WhatsApp. The founder enters it, the owner gets "sahi hai?", and only a "haan" records it. Log it in `evidence/pilots/log.md`.
5. **First question.** The owner asks "kis ka kitna baaki hai". The answer comes from the shop's own entries.
6. **Feedback.** Anything the owner says about it (bug, request, praise, confusion) goes in as a feedback item (`POST /api/v1/feedback`), with no names or numbers.

## Path B: the shop on Ledger Desk itself (after the pilot, once Meta and a production deploy are done)

1. **Invitation.** The founder adds the owner's email to `SIGNUP_ALLOWLIST` (or sends an organization invitation). Sign-up is refused otherwise (her "12a").
2. **Sign in** at the Ledger Desk site. The shop is created with the owner as `owner`.
3. **Link WhatsApp.** In the site, get a 6-digit code (valid for 10 minutes), then send `link <code>` from the owner's phone. Only that number can act for the shop.
4. **Staff (optional).** Invite staff by email. Staff can see balances and nothing else (her "b").
5. **Opening balances**, as in Path A, step 3.
6. **First entry and first question**, as in Path A, now on Ledger Desk's own number.
7. **Claude or ChatGPT (optional).** Add the connector at `https://<prod-domain>/mcp`. It needs the OAuth sign-in from step 21, which is **not wired yet**. The owner signs in, and the AI can prepare entries but never confirm them: the owner answers in the form.
8. **Month-end close.** On the last day, the owner gets a summary and a signed link. The month is closed only through that link (or the form in Claude or ChatGPT).

## What owners ask (draft answers; the founder checks them)

| Question | Answer |
| --- | --- |
| "Galat entry ho gayi?" | Say "nahi" to the "sahi hai?" question. If it was already confirmed, send the correction as a new entry. Nothing is changed silently. |
| "Mera data kaun dekhta hai?" | Only you, the founder and the partner. See `privacy-notice.md`. |
| "Band karna ho to?" | Say so at any time. Your records are deleted on request (step 30 builds the deletion). |
