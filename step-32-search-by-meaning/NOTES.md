# Step 32 notes

**Done when** (founder, 16 Dec 2026, her words, rewritten the same night): "Kaam tab mukammal hai jab owner ka sawal uske apne document se line number ke saath jawab aye, raqam par sirf sured answer aye , aur sub tests pass ho jain."

> **Status (15 Dec 2026): the core is built; it is not yet a tool customers can call.** Her decision is in the decision log: amounts get only a sure answer or "darj nahi hai"; general questions may get the nearest passage, marked "pakka nahi", with the offer to ask the reviewer.

## What exists

- `migrations/013_search.sql`: pgvector, `documents` and `passages` under forced row-level security, an HNSW index, and a read-only `knowledge_passages` table for the expert's approved rules.
- `src/search/chunk.ts`, `src/search/search.ts` (ingest once per file; meaning first, words second; answer, unsure or none), and `src/search/customer-balance.ts` (money: sure or "not recorded").
- Tests on PGlite with pgvector (`@electric-sql/pglite-pgvector` 0.1.3, a dev dependency): 7, including the tenant wall (shop B never finds A's document) and "the app can't write the expert's table". **Honest note:** these tests were written together with the code and passed on the first run, so no red run was seen. The one red run was the existing migration test, which failed until it loaded pgvector.

## Not done yet

1. **The real embedder.** Workers AI `@cf/baai/bge-m3` (1,024 numbers per passage) inside the free daily allowance. It needs an `AI` binding in `wrangler.jsonc` and a deploy, with her yes.
2. **The tool on the connector and the worker** (`search_documents`, `customer_balance`). Adding tools changes the tool list, so the founder must re-record tool selection on her laptop (`npm run tool-selection`, free) or CI goes red. New lines for these tools go in `evals/tool-selection.jsonl` first.
3. **The upload path** through the step 19 Workflow.
4. `evals/retrieval.jsonl`: 20 questions with the passage each should find, 5 of them unanswerable. Her target for recall and abstention comes first.
5. **The KSoR publish job:** `venture/ksor/build.lock.json` admits no document yet (the partner hasn't signed r01 to r13). The expert table stays empty until he does, which is the correct behaviour.
6. On Neon, run `npm run migrate` on dev to apply 013.

## Reflection (founder, 17 Dec 2026, her words)

- **What I learned:** Mujhe samajh aaya ke raqam ke mamle mein closest guess dena khatarnak ho sakta hai. Ghalat amount batane se business ka hisaab kharab ho sakta hai, is liye "darj nahi hai" kehna behtar hai.
- **What was hard, and how I got past it:** Mere liye yeh decide karna tha ke AI kab jawab de aur kab mana kare. Main ne rule rakha ke sirf confirmed information par jawab diya jaye, warna guess karne ke bajaye "darj nahi hai" kaha jaye.
- **What I will learn next on my own:** Main aage search ki accuracy test karna chahti hoon, aise sawalon ke through jin ke correct answers pehle se maloom hon, taake pata chale ke search kitni baar sahi information deta hai.
