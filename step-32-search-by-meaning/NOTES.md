# Step 32: Search by Meaning: Answers That Cite or Abstain

**Done when (drafted with my AI; confirm it is yours):** my customers' documents are searchable by meaning and by words inside my own Neon database under the tenant wall; every answer cites its document and lines (an expert rule cites its document and version) or plainly abstains; a fixed question set in CI fails the build below my targets; a draft rule is never found; and another company's closest passage is never returned.

## What was done (with my AI, 20 Dec 2026)

- `src/search/`:
  - `embedder.ts`: the `Embedder` contract, cosine, a deterministic test embedder (CI), and the Workers AI `bge-m3` adapter (1,024 dimensions).
  - `store.ts`: the passage/knowledge store contract, a memory version, and word scoring.
  - `neon-store.ts`: pgvector meaning search (`<=>`), full-text word search, and the shared knowledge table, all on the tenant transaction.
  - `ingest.ts`: line-aware passages, the step 31 privacy module before splitting, idempotent by content hash.
  - `service.ts`: `search_documents` logic - hybrid (RRF) search, a threshold, citations, expert rules with version, and abstention with an offer to ask the reviewer.
  - `publish.ts`: indexes only what `ksor build` admitted; a file not in the build lock is a draft and is skipped.
- `migrations/0007_search_pgvector.sql`: pgvector, `search_documents`, `passages` (with `company_id` - the step's `org_id`), HNSW and GIN indexes, forced RLS, `knowledge_passages` (shared, read-only to the worker), and the revoke that undoes Neon's automatic DML grant. Applied on the Neon dev branch (owner) on 20 Dec.
- The `search_documents` tool added once to `src/tools/registry.ts` (read-only, `read_books`), so the worker and the MCP server both get it.
- `evals/retrieval.jsonl` (21 questions: 12 answerable, 5 unanswerable, 4 other-company), `evals/retrieval-docs.json`, `evals/retrieval-targets.json`, `evals/retrieval.md`.

## Test results (20 Dec 2026)

- `test/search` (5 files): **14 passed**. It includes the cross-tenant case where B's passage really is the closest, idempotent re-ingest, citations, abstention, the viewer and outsider roles, the publish job's draft skip, and the search-index canary.
- `test/search/search-neon.integration.test.ts` on the real Neon dev branch (assertions as `ledger_worker`): **2 passed** - A never gets B's closest passage; the knowledge table refuses the worker's insert.
- Retrieval question set with the test embedder: **recall 10/12 = 0.83** (target 0.80), **abstention 9/9 = 1.00** (target 0.80).
- `tsc --noEmit` clean.

## What is not proven yet

- **The real embedder.** `bge-m3` runs through the Worker's AI binding, which exists only when deployed. The CI score above uses the test embedder: it measures the plumbing (tenant wall, citations, threshold, abstention), not meaning quality. The real-model score is not recorded yet.
- **Claude/ChatGPT pass** (`claude.png`, `chatgpt.png`): needs the founder's accounts.
- **The question set** is a draft written by the AI; the founder owns it and the targets.
- **The threshold** per flow is the founder's choice. **Decided 22 Dec 2026:** 0.50 provisionally (`SEARCH_THRESHOLD`), remeasured with real `bge-m3` on the retrieval targets before launch (decision log).
- **Embedding cost** for a typical customer (for step 36) is not measured.
- **Review pass (22 Dec 2026):** the production ingest/publish runner does not exist yet (`ingestDocument` and `publish` have tests only) and no deployment constructs `SearchService`; and the HNSW index is filtered after the ANN scan (pgvector post-filter), so on a large corpus a company could receive fewer than `k` rows even when matches exist - a tenant wall that is safe, with a recall limit to measure. Placeholder mappings are now one per document with a hashed nonce, avoiding collisions across documents.
- **Update (22 Dec 2026):** `deploy/pi-worker.ts` now constructs `SearchService` through `src/tools/tenant-services.ts` with the Workers AI `bge-m3` embedder (`workersAiEmbedder`) when the `AI` binding is present and `SEARCH_THRESHOLD` is set. Because the threshold is the founder's choice, there is no default: with `SEARCH_THRESHOLD` unset the `search_documents` tool reports "not configured". `wrangler.pi.jsonc` declares the `AI` binding. `test/tools/tenant-services.test.ts` covers construction and the invalid-threshold refusals. **Still open:** there is still no production ingest/publish runner, and the real `bge-m3` retrieval score is unmeasured. **Update (24 Dec 2026):** `SEARCH_THRESHOLD: "0.50"` is now set in `wrangler.pi.jsonc` (and deployed to `ledger-desk-pi-staging`), matching the founder's provisional 22 Dec decision-log value (not a measured operating point; it is remeasured with real `bge-m3` before launch). The stage 5 worker was also deployed to staging on 24 Dec 2026 (`/health` ok); no real bge-m3 retrieval run was performed.

## NEEDS HUMAN (exactly what I must do)

1. Rewrite/own the retrieval question set and set the targets; record the threshold choice.
2. Run the connector in Claude and ChatGPT and save `claude.png` and `chatgpt.png`.
3. Answer the eleven practice questions on my own and write three reflection lines.
4. Commit, tag `step-32-done`, push.

## Practice questions

Practice: 11 of 11 (1 D, 2 C, 3 A, 4 B D, 5 A, 6 C, 7 B, 8 C, 9 A, 10 B, 11 C)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 11 of 11).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would deploy early so the retrieval set runs on the real `bge-m3` embedder, since the score so far measures the plumbing with the test embedder, not meaning quality. I would write the retrieval question set and set the targets myself before running it, because the draft was written by my AI. I would also choose the threshold per flow and run the connector in Claude and ChatGPT to save the screenshots, which are still open.

## Reflection

1. I learned how semantic search with pgvector helps find relevant information based on meaning, while hybrid search improves results for exact names and codes. I also learned why citations, approved rules, tenant isolation, and correct abstention are important.
2. The hardest part was understanding how to balance finding relevant passages with avoiding unsupported answers, but I got past it by comparing retrieval results and learning when the system should abstain.
3. Next, I will learn more about pgvector, hybrid search, retrieval evaluation, and building reliable document-search systems with secure background processing.
