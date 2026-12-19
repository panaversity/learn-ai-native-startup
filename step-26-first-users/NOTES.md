# Step 26: First users (notes)

**Done when** (written by the founder, 15 Dec 2026, her words): "ye step tab complete hota hai jb app staging pe chale or 11/11 test pass hojain, purane step ki entries match ho jain ,5 shopkeepers entries bhejain, or feedback completed me likha ho ..." (revised by her the same night, with numbers)

> Prepared 14 Dec 2026 by the co-founder. The founder's choice on the card (14 Dec): build before the gate only what helps whatever the verdict says.

## What is built (tests: 191 pass, 18 live Neon tests skipped here)

- **Opening balances through the governed door** (`src/import/opening-balances.ts`, `door.importOpeningBalances`, `POST /api/v1/import/opening-balances`):
  - a `name,amount` file, checked line by line, where one wrong line refuses the whole file;
  - a preview posts nothing, and the confirm must name the batch id of the exact file previewed;
  - each row is posted once, with key `opening:<batch>:<n>`, so the pilot numbers can leave it out (her "11a");
  - owner only (role contract `import_opening_balances`), and every refusal is recorded as a decision.
  - Tests in `test/import/` (18): malformed files (11 kinds), preview, confirm once, a wrong batch, staff refused, cross-tenant, and through the API with a company field refused. They were written first and failed before the code existed.
- **Feedback intake** (`migrations/011_feedback.sql`, `src/feedback/feedback.ts`, `POST /api/v1/feedback`):
  - each item is bug, request, praise or confusion, with an optional correlation id and a description of 280 letters at most;
  - a phone number, email or ID-shaped number is refused, and the table is under forced RLS;
  - owner and staff can send.
  - Tests in `test/feedback/` (12). Migration 011 was applied to Neon dev on 14 Dec 2026 (forced RLS checked); not to production.
- **Documents (co-founder drafts, for her to check):**
  - `venture/product/docs/deploy.md`: the deploy checklist (nothing run yet);
  - `venture/docs/contract-of-success.md`: a template, which a lawyer should read;
  - `venture/docs/onboarding.md`: by hand now, and the full path later;
  - `venture/evidence/pilots/` (renamed from `pilot/`): `log.md`, `iteration-log.md`, `week-01.md` (hers to write first).
- **Permission:** all 5 shops said "haan" on 13 Dec (`data-permission.md`).

## Staging (her "44a", 14 Dec 2026)

- `ledger-desk-staging` deployed, with 7 secrets set on her own screen. With no sign-in, `/api/v1/balances` answers 401.
- `npm run staging-smoke` (a made-up shop on the dev database): **11/11 PASS**, including one confirm posting once, the smuggled company id refused and no session refused. Details are in `venture/product/docs/deploy.md`.
- On the way: Better Auth refused a request with no Origin (its CSRF check), and the sign-up allowlist refused an email that didn't match exactly. Both protections worked. The fixes were to the test script and her secret, not to the product.

## Still to do (only she can)

- **Contracts of success:** at least 2 shops, each with a written reply (a WhatsApp "mutafiq hun" counts), with redacted copies in `evidence/pilots/`. A spoken yes doesn't count.
- **Production deploy:** staging works. Production needs its own secrets and her yes, after the verdict.
- **The pilot log** for 14 and 15 Dec, her `week-01.md`, and 3 iteration cycles.
- Her "Done when" line, the practice questions, the talk-through and her reflection.

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 6), Q2 (Domain 6), Q3 (Domain 6). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:

## Reflection (written by the founder, 15 Dec 2026, her words)

- **What I learned:** "is step me test clear krna entries karna ye seekha"
- **What was hard, and how I got past it:** "mushkil ye tha k pilot ka pehla din tha to us hisab se entries bilkul sahi ani chahye 73% entries pehli baar mein sahi aayin, 90% nahi"
- **What I will learn next on my own:** "aage ye seekhna hai k in entries k sath data kese prepare hoga"
