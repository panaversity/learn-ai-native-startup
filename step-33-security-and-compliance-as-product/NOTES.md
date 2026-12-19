# Step 33: Security and compliance as product work (notes)

**Done when** (founder, 16 Dec 2026, her words): "Kaam tab mukammal hai jab 3 controls tests ke saath audit log, monthly access review, purana data remove karna, aur 4 documents jis me framework review, security page, subprocessors list, questionnaire ye sub shamil hai."

## Built so far (16 Dec 2026, co-founder, while her three decisions are pending)

Tests first, each seen failing before the code existed (`test/audit/audit.test.ts`, 7 tests):

- **Audit log** (`migrations/014_audit.sql`, `src/audit/audit.ts`): sign-ins, members added or removed, role changes, approvals by signed link, exports, deletions and administrator actions; who, which company, what, when. Append-only for the app role (no UPDATE or DELETE grant, tested), forced row-level security (a shop never sees another's rows, tested), readable by the company's owner only through `read_audit` in the role contract (staff and outsiders refused, tested), at `GET /api/v1/audit`. Details that look like a phone number, email or CNIC are refused. Actions on the books are **not** copied: the door's `door_decisions` already audit them.
- Wired in: Better Auth hooks (sign-in, member added or removed, role changed), the approval link, both founder-only admin routes. **Known gap:** Better Auth's member hooks don't say who made the change, so those rows name `auth:organization` as the actor. An audit write that fails is logged, not thrown, so a broken log can't lock an owner out.
- **Access review** (`src/audit/access-review.ts`): on the 1st of each month at 8 AM Karachi, each company's owner gets the list of member ids and roles to confirm ("sahi hai?"), queued once per company and month, and recorded in the audit log. A second run doesn't queue a second message, but it does add a second audit row.
- **Deletion** (step 30): the audit log is **kept** with `door_decisions` under her "40a" (1 year), with a lineage row.
- Full suite: 249 passed, 18 skipped (the live Neon tests); typecheck clean; tool selection 19/20 (tools unchanged).

## Waiting for the founder

1. ~~Done when~~ (written). 2. ~~Framework~~: (d), no formal standard yet, only the questions accountants ask (her answer).
3. ~~Retention periods~~: the co-founder's draft, which she accepted ("i agree for all"): books while a customer, then step 30's deletion (1 year after leaving, her 40a); AI conversations 90 days idle; queued messages 30 days after sending; audit 1 year; feedback 1 year. **Built** (`migrations/015_retention.sql`, `src/retention/retention.ts`, 4 tests, seen failing first): a daily job at 8 AM Karachi; the periods are fixed in the database function so the app can't ask it to delete more; only the company set in the transaction; the books untouched. Conversations: the Durable Object sets an alarm 90 days after the last message and deletes itself. ⚠️ How long the books must be kept by law: an accountant or tax adviser must confirm. **Decision proofs** (`door_decisions`, `case_records`): **kept with the books** (her choice, 16 Dec: "Saboot kitaab ke saath rakhein. Abhi yahi hai, aur meri raaye bhi yahi hai.").
4. Run `014_audit.sql` and `015_retention.sql` on dev and production (`npm run migrate`), then a deploy: **her yes given** ("han chala jai", 16 Dec).

Then: `security-page.md`, `subprocessors.md`, `questionnaire.md`, the deploy.md line, the procurement rehearsal.

## Migrations and deploys (16 Dec)

- Dev: `npm run migrate` ran 001 to 014 ("Ran now"; dev had never recorded its hand-applied migrations, so all ran again; they are written to be safe to re-run). Checked by the co-founder through the Neon connection afterwards: 14 recorded, `audit_log` exists, the dev data is intact (102 movements, 1 shop).
- Production: the migrate failed (the placeholder text was typed instead of the connection string), so production has 13 migrations and **no `audit_log`** while the new code is deployed (`6978117e`). Production has no shop signed up yet, so nothing is affected; the sign-in hook only logs its failure. **Update (16 Dec, checked by the co-founder in Neon):** production now has all 15 migrations recorded (the last applied 10:26 UTC), `audit_log` and `retention_purge` exist; dev has both too. Her later `npm run migrate` runs on both said "Ran now: none", as expected. The production password was pasted into the chat afterwards, so it must be rotated (see deploy.md).
- Staging deployed `2f219bb3`.

## Procurement rehearsal (talk it through)

1. *Co-founder as an accountant's purchase officer:* "If one of my clients leaves and asks for all their data, in how many days and in what form?" **Her answer:** "mai 7 days me file ki shakal me dungi".
2. *Follow-up:* "Which file (Excel, CSV or PDF)? Only the balance, or every entry with its date? The product doesn't export yet, so who makes the file? And if 20 clients ask at once, still 7 days?" **Her answer:** "csv behter rahegi / entry tareekh balance sub / file script se banti rahegi hr client ki / ji 7 din is enough".
   - *Co-founder's honest check:* CSV with every entry, date and balance is a strong answer. But no export script exists yet, so today the file would be made by hand; this is listed as a gap in `questionnaire.md`, not as a feature.
   - **Her decision (16 Dec):** "script abhi bana lo taake gap khatam hojai". Built the same day, tests first: `src/export/csv.ts`, `src/export/admin.ts`, `scripts/export-books.ts` (`npm run export-books -- <companyId> "<request ref>"`), `GET /api/v1/export.csv` for the owner, `export_books` in the role contract (owner, plus the one named identity `system:export` used only by her admin route), every export audited as `export`, `exports/` git-ignored. 8 tests in `test/export/export.test.ts`; full suite 261 passed, 18 skipped; typecheck clean. Not deployed yet.
3. *Co-founder as the purchase officer:* "Who at Ledger Desk can see my client's entries? And does your AI learn or train on my data?" **Her answer:** "sirf owner dekh sakta hai / nahi train nahi hoga".
   - *Co-founder's honest check:* in the product, yes, only the owner (staff see balances). But the founder herself can see the data (database console, the admin export, and her own WhatsApp during the pilot), so the questionnaire says so. On training: our own code trains nothing, but Groq's terms on training and retention have **not been read yet**, so "nahi train hoga" can't be promised until they are; the questionnaire keeps that row as a Gap.
4. *Co-founder as the purchase officer:* "Do your staff accounts have 2-step sign-in? And if data leaks, within how many hours will you tell me?" **Her answer:** "han, 1 ghantay me".
   - *Co-founder's honest check:* the sign-in code has no two-factor yet, so "han" can't go in the questionnaire; it stays a Gap until built. "1 ghantay me" is recorded as her promise; it isn't written as a procedure yet (who checks, how she finds out at night).
- **Groq terms, read 16 Dec 2026 at her request ("websearch krlain"), by the co-founder:** Services Agreement (last modified 22 June 2026) s.4.2, "Groq is not permitted to use Inputs or Outputs for training or fine-tuning any AI Model Services"; "Your Data" page, "By default, Groq does not retain customer data for inference requests", abuse and reliability logs "up to 30 days", stored in Google Cloud in the US; Zero Data Retention is a console setting. Her "nahi train nahi hoga" now has a source. The DPA is still unread.
- **Her follow-ups (16 Dec):** two-factor later ("abhi sign in ko bilkul simple rkha jai bacuse abhi sub cheezain nw hain to then hum is me 2 step bhi add kardenge aage chal kar"); leak notice changed to "24 ghantay"; production password reported rotated ("ji badal diya hai"); later Neon showed no change, she first chose not to rotate ("password ka masla nhi hai mjhe change nahi karna"), then did ("badal dete hun passwords"): both rotated at 15:33 and 15:34 UTC, checked in Neon. Both decisions are in the decision log. Groq Zero Data Retention: her answer "no" (left off). Worker secret re-set: "haan" (the real rotation followed later the same day; see deploy.md).
5 to 7. *Co-founder as the purchase officer:* backups; no certificate; what if the founder stops. The co-founder drafted suggested answers at her request ("iske answer mjhe suggest karain"); **her final answers, in her words:**
   - **5.** "Agar zaroorat pade to hum database ko pichhle 6 ghanton ke kisi bhi point par restore kar sakte hain, aur is process mein lagbhag 2 ghante lagne chahiye. Lekin sach yeh hai ke humne abhi tak restore karke test nahi kiya. Free plan mein 6 ghante se purana data bhi recover nahi ho sakta. Yeh hamari ek limitation hai."
   - **6.** "Abhi hamare paas ISO ya SOC 2 certification nahi hai, kyunke hum ek nayi aur chhoti company hain. Lekin aap hamara security page, subprocessors ki list aur yeh questionnaire dekh sakte hain, jahan humne apne security measures aur limitations dono clearly bataye hain. Har shop ka data alag aur secure rehta hai, aur aap jab chahein apna data CSV mein export kar sakte hain."
   - **7.** "Aapke data ki ownership hamesha aapki rahegi. Agar kabhi service band karni padi, to hum har shop ko 30 din pehle inform karenge, unka data CSV mein provide karenge aur uske baad data delete kar denge. Filhaal yeh commitment officially documented nahi hai. Agar hum is policy ko adopt karte hain, to ise security page par bhi clearly mention karenge."

## Closing the gaps (16 Dec 2026, her "gaps ko commplete karlain?")

Done by the co-founder the same day:
- **Restore drill** (her answer 5 said "abhi tak test nahi kiya"): dev restored to 12:45 UTC on a new branch with Neon's point-in-time restore; ready in about 7 seconds; every count matched dev (1 shop, 31 customers, 102 entries, total 53,271.90, 15 migrations). Branch deleted afterwards. Answer 5's "not tested" is now out of date.
- **Shutdown promise** (her answer 7): taken as adopted by her "gaps ko commplete karlain"; now on `security-page.md` and in the questionnaire. She can still change it.
- **Incident response:** `venture/docs/security/incident-response.md`, a one-person procedure around her 24-hour promise, with a log (first row: the exposed password, rotated).
- **Encryption at rest:** each provider's statement quoted and linked in the questionnaire (Neon AES-256; Durable Objects; R2; Groq DPA Annex II).
- **Groq DPA read:** breach notice to us "within 72 hours"; deletion on request within 180 days; data may be processed in the US and other countries.

Still open, honestly (ranked by what an accountant asks first):
1. **The legal period for keeping books**: needs an accountant or tax adviser in each customer's country.
2. **Nobody but the founder** can reach the data or act if she can't (her answer 7). Only a second trusted person or a written handover fixes this.
3. **Two-factor sign-in**: her choice, later.
4. **Who changed a role** isn't recorded (Better Auth's hook doesn't give the actor), and Neon console reads aren't audited.
5. **The CSV export isn't deployed yet**: needs her "haan" to deploy.

## Practice questions

*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 11 (deferred by her on 16 Dec: "practice questions abhi rehne do")
- Domains of the ones I missed:

## Reflection (her words, 16 Dec 2026; final lines sent after the co-founder's feedback on her first draft)

- **What I learned:** "Accountant questions ke answers saboot ke saath dena, aur jo hum nahi karte use gap ki trha likhna, chhupana nahi."
- **What was hard, and how I got past it:** "Band hone ka wada (30 din, CSV, phir mitana) chunna mushkil tha, kyunke wada likhna aasaan hai lekin nibhana nahi. Main ne pehle decision log mein wajah likhi, phir security page par daala."
- **What I will learn next on my own:** "Two-factor sign-in khud set karna seekhungi, aur ek bharose ke doosre insaan ko access dene ka tareeqa."

**Deploy:** her "deploy ki haan" (16 Dec), staging first, then production: production `b1f601fc` deployed the same day.

- Staging `657b441e` deployed. Her first export test on staging failed with a 500 (Cloudflare 1101). Found by the co-founder: her request reference "request test 2026-12-16" was refused by the audit log, because a full date looks like a phone number. The door had already logged the export (`export_books`, 5 rows) but no file was sent and no audit row was written. Fixed with a failing test first: the route now checks the reference **before** exporting and answers 400 with a hint (`req-16dec`). 9 export tests pass. Production held until staging passes.
- Staging `98c80679` redeployed; her export test "req-16dec" saved a CSV with **5 entries**, audited as `export` (1 row in dev's audit log, checked in Neon). 5 is right: the signed-up staging shop has 5 entries; dev's other 97 entries belong to 20 made-up companies left by earlier live tests, which never signed up (the co-founder's "102" counted all companies). The file is hers to delete after checking (it holds customer names).
