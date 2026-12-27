# Security at Ledger Desk

Draft with my AI (21 Dec 2026), for customers. Plain words. **Ledger Desk is not certified
today**: we hold no SOC 2 report, no ISO certificate and no other security certification. What
follows is what we have built and tested, and what we have not. Where something is not done yet,
it says so.

We are Ledger Desk (working name). We keep and close the books for small retailers, so we hold
some of the most sensitive records a business has. This page says how we keep them apart, who can
see them, how long we keep them, and how to report a problem.

## How your data is kept apart

Every record is stored under your company's own tenant key, and the database is configured to
refuse rows that do not match the company of the signed-in person - even if the application
asked for them by mistake. The company always comes from your sign-in, never from a message, a
document or the AI model. This is tested with two made-up companies trying to reach each other's
records in every store (`test/cross-tenant/` in our repository).

What this does not mean: it is one layer of many, not a guarantee that nothing can ever go wrong.
We also keep the DSoR door's records (who did what through the governed process) and, from this
release, an audit log.

## Who can see your data

- **Your own people**, by role: an owner, a reviewer or a viewer. A viewer can read the books; a
  reviewer can also approve a close; an owner can also post, change settings and read the audit
  log.
- **The reviewer you name** for your close, for the work they review.
- **Our team**, only when needed to run the service for you.
- **Model providers**, when the AI worker reads or writes with a model. See below and our
  [subprocessor list](subprocessors.md).

Only your company's owner can read your company's audit log. A viewer or reviewer cannot.

## AI and your data

Our AI worker uses model providers (today Google's Gemini through our routing). We send only what
the job needs, we do not use your data to train models, and we ask providers not to train on it.
Prompt logging at our AI gateway is off at deploy. **This is not fully verified yet:** each
provider's data-use and retention settings must be confirmed and are listed as a gap in the
[subprocessor list](subprocessors.md).

Before text goes to a model, a privacy filter marks personal data in it. It is a **measured
layer, not anonymization**:

- Fixed-format rules (emails, phone numbers, account numbers, key-shaped secrets) found **100%**
  of those values in our 100-case test corpus.
- Person names were found **0%** of the time by the rules alone. The OpenAI Privacy Filter model
  that is meant to find names has **not been measured yet** in our environment, so no recall
  number for it is claimed.
- It can miss uncommon names, initials, other scripts and languages, so it is one layer beside
  least data, retention and deletion - not a replacement for them.

Our evaluation is in `venture/product/docs/privacy-filter-eval.md`; it lists the method, the
numbers and the limits.

## Encryption

- **In transit:** HTTPS/TLS for every connection.
- **At rest:** we rely on our providers' encryption (Neon states AES-256 at rest and TLS 1.2+ in
  transit; Cloudflare states its own controls). We hold no encryption keys of our own, and the
  exact settings of each service are to be confirmed and recorded.

## Audit and access reviews

- Every action through the governed door is already recorded (decision, intent, evidence,
  approval).
- The audit log adds what the door does not see: sign-ins, role changes, approvals (pointing at
  the door's record), exports, deletions and administrator actions, with who, which company, what
  and when. It is append-only: nothing can edit or delete an entry.
- Each month, the owner receives the list of who is in the company and in which role, to confirm
  or remove. The review never contains another company's members.
- The audit events from the live sign-in and role-change paths are still being wired, and the
  monthly review is not scheduled yet: both are gaps we are closing, not things you can rely on
  today.

## How long we keep it

These are **proposals**, not decided periods (the founder decides; the law where you operate may
require longer for books):

| Data | Proposed period | Why |
| --- | --- | --- |
| Your books, entries, door records and approvals | As long as the contract, then 7 years | bookkeeping and tax rules; your accountant confirms |
| Receipts | With the books | evidence for the entries |
| Audit log | 7 years with the books | the trail of actions |
| Conversations and drafts | 30 days after the job | support and disputes |
| Usage rows (no content) | 12 months, then aggregated | measuring |
| Placeholder mappings (personal data) | 30 days | only until the restoring code has run |

Our retention job deletes expired data per company. It skips any class whose period is still a
proposal, so nothing is deleted under an undecided period.

## Deleting your data

Write to us and ask. We confirm who is asking, run the deletion against every store we control,
verify it, and send you the record: what was deleted, what was verified, and what we must keep and
why (see `venture/product/docs/deletion.md`). Append-only records are erased, not rewritten: the
personal content is replaced with a marker and an erasure record is added. What a law requires us
to keep (for example books) stays, with its personal content erased.

## What we do not claim

- We are **not certified**: no SOC 2, ISO 27001 or other certificate, and no audit report.
- We are **not "certification-ready"**: that phrase means certified to many buyers, so we do not use
  it.
- No service-level guarantee yet; the pilot terms say so.
- We are not a substitute for your accountant or for legal advice.
- The privacy filter is not anonymization and comes with no guarantee.

## Report a security problem

Contact: **to be filled in before the pilot** (one address, and who answers it). Until then,
report it to the person who onboarded you. We do not run a bug bounty. Please do not test against
real customer data, and give us a reasonable time to fix it before telling anyone else.

## Read more

- [Subprocessors](subprocessors.md) - every company that processes your data, and what each sees.
- [Questionnaire answers](questionnaire.md) - the long version, with evidence.
- [Framework review](framework-review.md) - where we stand against SOC 2, plainly.

This page is updated with each release; the deploy checklist asks for it.
