# Framework review (step 33)

> **Preparation, not a certification or a legal opinion.** Drafted by the co-founder, 16 Dec 2026. The founder chose the framework: **no formal standard yet** (no SOC 2, GDPR or HIPAA), only the questions shops and their accountants ask (her "2.d", decision log). If a buyer, a reseller or a law names a standard, this review is redone against it. What the law of her customers' country requires is for a qualified local adviser to confirm (`docs/founding-across-borders.md`).

## The questions, and where the product answers them

| # | What a shop or its accountant asks | Where the product meets it (evidence) | Gap |
|---|---|---|---|
| 1 | Who can see my books? | The company always comes from the sign-in, never from input (`src/tenant/tenant.ts`); forced row-level security on every table (`migrations/001`–`015`); roles in one table (`src/auth/roles.ts`), re-checked on every call; cross-tenant suite in CI (`test/tenant/`, `test/cross-tenant/`) | — |
| 2 | Can anyone change an entry without me? | Nothing is posted before the owner's "haan" (`src/dsor/door.ts`, `test/udhaar-slice.test.ts`); each entry posts once per message (idempotency key) | — |
| 3 | Where is my data kept? | Neon Postgres, region **AWS ap-southeast-1 (Singapore)** (Neon project settings); Cloudflare Workers and Durable Objects (Cloudflare's network) | The Durable Object's location isn't pinned |
| 4 | Which AI sees my data? | Groq, model `openai/gpt-oss-120b` (`wrangler.jsonc`). Known customers' names, phone numbers, emails and CNICs are masked before the model (`src/privacy/privacy.ts`, `test/privacy/canary.test.ts`) | **A new or misspelled name reaches the model unmasked the first time** (her accepted limit, step 31); no measured filter; Groq's data terms not yet read (`subprocessors.md`) |
| 5 | How long do you keep it? | Retention per data class, daily job (`migrations/015_retention.sql`, `test/retention/`) | The legal period for keeping books: accountant or tax adviser to confirm |
| 6 | Would I know if someone looked or changed something? | Actions on the books: the door's decision records, reads included (`door_decisions`). Sign-ins, member and role changes, approvals, admin actions: the audit log, owner-only (`migrations/014_audit.sql`, `test/audit/`). Monthly access review to the owner | Role-change rows don't say who made the change (`auth:organization`) |
| 7 | Can I take my data out, or delete it? | Deletion of a company from every store, with lineage (`src/deletion/delete-company.ts`, `test/cross-tenant/deletion.test.ts`) | Export built 16 Dec (`src/export/`, `test/export/`): owner CSV download and the founder's audited export on request |
| 8 | Is it encrypted? | In transit: TLS to Neon (`sslmode=require`), HTTPS on Workers | At rest: the providers' claims, not yet linked from their own docs |
| 9 | Backups? | Neon point-in-time restore, 6 hours of history on the current plan (project setting `history_retention_seconds` 21,600) | 6 hours is short; a longer window needs a paid plan |
| 10 | Who at Ledger Desk can reach my data? | The founder only (database owner credential, admin token, both secrets on her screen) | No written record of two-factor sign-in on Cloudflare, Neon and GitHub; the production database password was once shown in a chat and **rotated** on 16 Dec (`docs/deploy.md`) |
| 11 | How do I report a problem? | In-product feedback (`/api/v1/feedback`) | No published security contact or incident steps |
| 12 | Who else gets my data? | `subprocessors.md` | — |

## Remediation sequence (most deals lost first, the co-founder's ranking for her to change)

1. ~~Owner export of the books (question 7)~~: built 16 Dec, the founder's choice ("script abhi bana lo taake gap khatam hojai").
2. Two-factor sign-in on Cloudflare, Neon, GitHub and Groq, written down (question 10).
3. Read Groq's Services Agreement and DPA: training, retention, region (question 4).
4. A security contact and three-line incident steps on the security page (question 11).
5. Link the providers' encryption-at-rest statements (question 8).
6. Record who changed a role (question 6).
7. Legal retention period for books, from an adviser (question 5).
