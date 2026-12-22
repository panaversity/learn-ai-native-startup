Done when (founder, 20 Dec 2026, her words): Immutable releases, canary deployment, automatic rollback aur shop-wise release isolation implement hui. 456 tests pass hue aur typecheck clear raha.

Production: https://ledger-desk-prod.kiryana-ai.workers.dev   Staging: https://ledger-desk-staging.kiryana-ai.workers.dev
Route: On my own
Hours (founder, 20 Dec 2026, her words): 3 ghantay

# Step 44: Releases and Typed Tools notes

> **Scaffold by the co-founder, 17 Dec 2026.** Facts and links come from the repo. Every ⏳ and every section marked *yours* must be written by the founder in her own words; the co-founder's grade is labelled as the co-founder's.

## Status (17 Dec 2026): **running**

- Where it stands: releases and typed tools built and tested; the next deploy (step 43's model change) is the first release to watch as a canary.
- Done-when, hours, What I did and reflection written by the founder, 20 Dec.
- Tag `step-44-done`: only when the evidence above is in, and all tags at the very end.

## What I did (founder, 20 Dec 2026, her words)

Release system banaya jismein nayi release pehle canary par test hoti hai. Owner ki corrections barhne par system automatically previous release par rollback kar sakta hai.

Facts behind it (co-founder):

- Releases with a canary and a budget (your "7. theek"); typed tools; release store in `src/`.
- Deploy history in `venture/product/docs/deploy.md`.

## Dr. Gilsdorf rounds

Round 1 (co-founder's grade, 17 Dec 2026): **6/10**: releases and typed tools built with tests; no real canary release observed yet. Round 2: ⏳ after you close a gap.

## Practice

Practice: 8 of 10 (founder, without AI, 14 to 15 Dec 2026; `venture/docs/practice-scores.md`)
Missed: 2, 3 (D4, D4)

## What I would do differently *(yours)*

⏳

## Reflection (founder, 20 Dec 2026, her words)

Maine seekha ke production mein sirf naya feature launch karna kaafi nahi. Agar release mein problem aaye toh customer ko nuqsan se bachane ke liye reliable rollback bhi zaroori hai.
