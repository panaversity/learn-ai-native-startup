Done when (founder, 19 Dec 2026, her words): Sandbox par adapter ke tamam 7 checks pass ho gaye. Customer create hua, udhaar sirf ek baar post hua, duplicate detect hua, reconciliation complete hui aur final amount 500.10 bilkul sahi aayi.

Production: https://ledger-desk-prod.kiryana-ai.workers.dev   Staging: https://ledger-desk-staging.kiryana-ai.workers.dev
Route: On my own
Hours (founder, 19 Dec 2026, her words): 5 hours

# Step 45: Your Moat notes

> **Scaffold by the co-founder, 17 Dec 2026.** Facts and links come from the repo. Every ⏳ and every section marked *yours* must be written by the founder in her own words; the co-founder's grade is labelled as the co-founder's.

## Status (17 Dec 2026): **running**

- Where it stands: QuickBooks adapter passes the contract with a fake; `npm run qbo-sandbox` waits for her free Intuit sandbox account.
- Done: sandbox run 7/7 (19 Dec); Done-when, What I did and reflection (hers, 19 Dec). Hours: 5 (hers).
- Tag `step-45-done`: only when the evidence above is in, and all tags at the very end.

## What I did (founder, 19 Dec 2026, her words)

Maine QuickBooks adapter ko usi contract ke peeche banaya jo Neon adapter use karta hai, taake dono kaam ek hi interface ke through hon. QuickBooks connection sirf owner connect kar sakta hai. Is ke baad sandbox mein 7 checks chala kar adapter ka kaam verify kiya.

Facts behind it: moat in `venture/docs/moat.md`; adapter `src/dsor/quickbooks.ts`; sandbox run 7/7 on 19 Dec (`venture/docs/integration-audit.md`).

## Dr. Gilsdorf rounds

Round 1 (co-founder's grade, 17 Dec 2026): **5/10**: adapter passes the contract with a fake; no sandbox run; moat is still a plan, not measured. Round 2: ⏳ after you close a gap.

**19 Dec 2026:** the QuickBooks adapter passed Intuit's sandbox, 7/7, on the founder's laptop (`venture/docs/integration-audit.md`).

## Practice

Practice: 9 of 12 (founder, without AI, 14 to 15 Dec 2026; `venture/docs/practice-scores.md`)
Missed: 1, 2, 3 (D3, D3, D3)

## What I would do differently *(yours)*

⏳

## Reflection (founder, 19 Dec 2026, her words)

- **What I learned:** Maine seekha ke kisi transaction ka side effect dobara nahi hona chahiye. Is ke liye idempotency key zaroori hai, aur write karne se pehle existing record check karna chahiye. Reconciliation se apni books aur QuickBooks ke records match karna bhi seekha.
- **What was hard, and how I got past it:** Token sirf ek ghante ke liye valid tha, jis ki wajah se 401 error aa raha tha. `.env` file mein quotes, spaces aur commas ka issue bhi tha. Ek jagah item ki bajaye company ka naam use ho raha tha. Maine script ka check chalaya, jis ne asal error `Token expired` identify kar diya. Phir issues theek karke checks dobara run kiye.
- **What I will learn next on my own:** Main refresh token ke zariye automatically naya access token lena seekhna chahti hoon. Is ke baad kisi real shop ke liye QuickBooks sync test karungi
