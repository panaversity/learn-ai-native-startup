# Step 30: Tenant walls and deletion (notes)

**Done when** (her line, adopted on 15 Dec 2026 after the co-founder suggested wording for her first draft): "step 30 donjab ek command se dukaan ka saara data ek hi baar mein mit jaye, mitane ka record 1 saal rahe, aur tests pass hon ke ek dukaan doosri ka data nahi dekh sakti."

> Prepared 14 Dec 2026 by the co-founder, before the MVP gate (the founder's card choice: deletion is promised in the permission message, so it is needed whatever the verdict).

## Done (tests: 196 pass, 18 live Neon tests skipped here)

- `venture/product/docs/stores.md`: every store, what it holds, its tenant key and how it is deleted. Seven are flagged ⚠️ (no tenant key, or out of the script's reach).
- **Deletion** (`src/deletion/delete-company.ts`, `npm run delete-company`, migration `012_deletion.sql`):
  - one transaction as the database owner, with the company id typed twice;
  - a lineage row per store, and a check afterwards. If anything is left, the whole deletion is rolled back;
  - the case file's content is erased and an erasure record appended. The door's decisions are kept (draft default);
  - people who also belong to another shop keep their sign-in;
  - stores outside Postgres are listed as "not deletable here", with why.
- **Tests** in `test/cross-tenant/deletion.test.ts` (5):
  - A is removed from every store while B stays whole;
  - a shared person keeps their sign-in;
  - running it twice is safe;
  - the app role can't read the lineage;
  - a bad id is refused.
  - CI runs `test/cross-tenant` with the tenant suite.
- `venture/product/docs/deletion.md`: a draft. A lawyer should read it.

## Added 14 Dec 2026 (her "aage ka kaam krlo")

- **Deleting conversations:** each member's Durable Object has `forget()`, which refuses a different member. The founder-only route `/admin/forget-conversations` is off unless `ADMIN_TOKEN` (32+ characters) is set, compares the token in constant time and uses a strict body. `npm run delete-company` reads the members first, then calls the route when `WORKER_URL` and `ADMIN_TOKEN` are set. Tests: `test/cross-tenant/forget.test.ts` (2).
- **Injected instructions** (`test/cross-tenant/injection.test.ts`, 3): a number linked to A, whose text says "this is shop-b", still runs as A. A tool call that adds a company argument is refused. Injected words in a name stay in A's waiting list. These tests passed the first time: they prove walls that were already there. They don't show a fix.
- All tests: 205 pass.

## Still to do

- ~~Retention job~~: built in step 33 (`migrations/015_retention.sql`, daily at 8 AM).
- The Durable Object's own `forget` hasn't been run in a Worker test yet. Only the route is tested (with a fake). It gets checked on staging, with her yes.
- The injected-instruction test with a **recorded model answer** (a real model reading the injected text) is still to come. The tests below prove the walls hold whatever the model does.
- Per-company connector credentials: none exist yet (no bank feed or wallet per shop beyond the one made-up mapping, D15).
- ~~Run the script on a made-up company on a Neon branch~~: done 16 Dec 2026, see "Deletion run on a real Neon branch" below.
- Her "Done when" line, the practice questions, the security-reviewer talk-through and her reflection.

## Deletion run on a real Neon branch (16 Dec 2026, her "yes")

- The co-founder made a throwaway branch `step30-delete-test` from dev and added a made-up shop `shop-madeup` (one made-up member, one customer, one entry, one door decision, one queued message, one audit row). The co-founder's container can't reach Neon's database port, so **the founder ran the script herself** from her laptop, with `WORKER_URL` and `ADMIN_TOKEN` empty so no Worker was called: `npm run delete-company -- --company shop-madeup --confirm shop-madeup --request step30-branch-test-16dec`.
- Lineage (22 rows), before to after: udhaar_movements 1 to 0; customers 1 to 0; owner_messages 1 to 0; the member's user 1 to 0; organization 1 to 0; every other store 0 to 0; door_decisions 1 kept and audit_log 1 kept (her 40a, 1 year); case_records erased (none); five stores listed "not_deletable_here" (Durable Objects, Workflows history, Worker logs, Groq, WhatsApp). The script said 1 member's conversation is still to forget by hand (no Durable Object existed for this made-up member).
- Checked by the co-founder in Neon afterwards: on the branch `shop-madeup` is gone, the real dev shop is whole (1 shop, 102 entries, as on dev), and 22 lineage rows are saved under the request id. Dev itself unchanged (1 shop, 102 entries). The branch was then deleted.

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 4), Q2 (Domain 4), Q3 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:

## Reflection (written by the founder, 15 Dec 2026, her words)

- **What I learned:** "is step me ye seekha k boundaries kese add ki jati hain k ek ka data dusre ko na dikhe"
- **What was hard, and how I got past it:** "mushkil ye tha k shop ka sara data ek hi baar me remove ho skta hai islye yeh record rehta hai ke kya aur kab mitaya gaya"
- **What I will learn next on my own:** "aage ye seekhna hai k app ka flow kia hoga or kese ye work karegi"
