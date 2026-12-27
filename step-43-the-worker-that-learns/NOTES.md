# Step 43: The Worker That Learns

**Done when (draft written with my AI from the step README - confirm or rewrite in your own words):** an `experience` table and a pgvector `memory` table exist under row-level security, a scheduled Dream Workflow on the cheapest qualifying model writes candidate lessons with their evidence without ever writing memory, a recurring way of working can be proposed as a KSoR draft that only the expert approves, and `learning-rules.md` records the rules and pass bar I wrote before the first dream.

## Practice questions

Practice: 10 of 10 (1 A, 2 B, 3 C, 4 B D, 5 A, 6 C, 7 D, 8 C, 9 A, 10 B)
Missed: none

Answered on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script.

## Reflection

1. I learned that an AI worker can improve through experience records and carefully managed memory. I also learned about provenance, Dream processes, and evaluation gates that help ensure learning is reliable.
2. The difficult part was understanding how an AI worker should learn without treating every past experience as a verified fact. I understood why memory needs sources and evaluation before new knowledge is trusted.
3. I will explore agent memory architectures, experience records, provenance tracking, and evaluation systems.

## Build: the agent side of step 43 (code with fakes)

Built 21 Dec 2026, in `venture/product/src/learning/` with tests in `venture/product/test/learning/`. No real model, no real database: the model, worker, judge and stores are fakes.

- `types.ts`: strict Zod schemas for an **experience record** (what happened, the worker's output, accepted/corrected/rejected, the correction and why, cost, correlation id, provenance, company) and a **memory record** (lesson, evidence, company, scope, status candidate/approved/rejected, author model, version, decision). A corrected assignment must record what changed and why; only an approved lesson can be shared; a candidate is never shared and has no decision.
- `store.ts`: `ExperienceStore`, `MemoryStore` and `CandidateStore` interfaces with in-memory implementations shaped like Neon rows. Every read filters by company **first**, before ranking, sorting or the limit. The candidate store refuses anything that is not a candidate, so it can never become a back door to approved memory.
- `dream.ts`: `Dream` takes an injected `DreamModel` (a fake in the tests), reads one company's recent experience, and writes **only candidate lessons** to the candidate store. A proposal that cites an experience the dream did not read is refused and nothing is written; a proposal that tries to arrive approved or name a company is refused by the strict schema; too little evidence or a duplicate lesson is reported as rejected.
- `gate.ts`: `Gate` with an injected worker, code check and judge. It tests **held-out cases only** (same company, source experience not in the lesson's evidence), runs **code checks first**, calls the judge only for cases that passed them and only if the code bar is met, and refuses a judge whose model id equals the lesson's author. The pass bar is parsed, copied and frozen when the gate is built, so changing the caller's object later changes nothing.
- `index.ts`: the module's exports.

Results: `npx vitest run test/learning` -> 4 files, 36 tests passed. `.\node_modules\.bin\tsc --noEmit` -> clean. Every number in the tests is made up and labelled.

### Proposed migration SQL

Proposal only, for the founder to review. **Update (24 Dec 2026):** the proposed SQL was copied into `venture/product/migrations/0014_learning_tables.sql` (with grants to `ledger_worker` and a re-run guard) and applied to the **Neon dev branch** (owner) on 24 Dec 2026; the tenant wall and read-only/append rules were verified by `venture/product/test/feedback/feedback-neon.integration.test.ts` (the learning-table cases, 4 passed total in that file) and by the full suite against Neon (602 passed, 16 skipped). It is **not** applied on the production branch. No Neon adapters, Dream Workflow or schedule are wired yet.

```sql
-- Proposal, not applied. company_id always comes from the tenant, never from input.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE experience (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  assignment_id text NOT NULL,
  finished_at timestamptz NOT NULL,
  what_happened text NOT NULL,
  worker_output text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('accepted', 'corrected', 'rejected')),
  correction jsonb,
  cost jsonb,
  correlation_id text NOT NULL,
  provenance jsonb NOT NULL,
  privacy jsonb,
  UNIQUE (company_id, assignment_id)          -- one row per finished assignment
);

CREATE TABLE memory (
  id text PRIMARY KEY,
  company_id text NOT NULL,                    -- origin company, kept even when shared
  scope text NOT NULL CHECK (scope IN ('company', 'shared')),
  status text NOT NULL CHECK (status IN ('candidate', 'approved', 'rejected')),
  lesson text NOT NULL,
  evidence jsonb NOT NULL,
  author_model_id text NOT NULL,
  version integer NOT NULL,
  embedding vector(1024),
  created_at timestamptz NOT NULL,
  decided_at timestamptz,
  decided_by text,
  CHECK (scope = 'company' OR status = 'approved')
);
CREATE INDEX memory_company_idx ON memory (company_id);
-- The query filters by company first, then orders by distance:
--   WHERE company_id = $1 AND status = 'approved' ORDER BY embedding <=> $2 LIMIT $3
CREATE INDEX memory_embedding_idx ON memory USING hnsw (embedding vector_cosine_ops);

CREATE TABLE memory_candidates (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  lesson text NOT NULL,
  evidence jsonb NOT NULL,
  author_model_id text NOT NULL,
  created_at timestamptz NOT NULL
  -- no status column: a candidate is a candidate by where it lives
);

ALTER TABLE experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE experience FORCE ROW LEVEL SECURITY;
ALTER TABLE memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE memory FORCE ROW LEVEL SECURITY;
ALTER TABLE memory_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE memory_candidates FORCE ROW LEVEL SECURITY;

CREATE POLICY experience_company ON experience
  USING (company_id = current_setting('app.company_id', true))
  WITH CHECK (company_id = current_setting('app.company_id', true));

CREATE POLICY memory_visible ON memory
  USING (company_id = current_setting('app.company_id', true)
         OR (scope = 'shared' AND status = 'approved'))
  WITH CHECK (company_id = current_setting('app.company_id', true));

CREATE POLICY memory_candidates_company ON memory_candidates
  USING (company_id = current_setting('app.company_id', true))
  WITH CHECK (company_id = current_setting('app.company_id', true));
```

### TO CONFIRM (founder)

- ~~`learning-rules.md` is yours and does not exist yet.~~ **Confirmed (2026-12-27, Faqeha Noor):** `venture/docs/learning-rules.md` is confirmed and recorded in `venture/docs/decision-log.md`. **Dream run is NOT authorized yet** (implementation/eval evidence/Step 44 budget verification + separate run authorization still required).
- **The dream model.** Still TO CONFIRM: choose cheapest model that qualifies on documented eval; record model id/dataset/results/cost/latency in `venture/docs/decision-log.md`.
- ~~**The gate's pass bar:** `minHeldOutCases`, `minCodePassRate`, `minJudgeScore`, written before the first dream.~~ **Confirmed (2026-12-27):** `minHeldOutCases=20`, `minCodePassRate=0.95`, `minJudgeScore=0.90` (0-1), judge != author, held-out separate, code checks first.
- ~~**The privacy flow and action** for experience and memory in `personal-data-flows.md`~~ **Confirmed (2026-12-27):** experience = `mask and restore`; memory/lesson = `mask`; no raw secrets/PII; mappings internal.
- ~~**Whether a shared lesson keeps its origin company id.**~~ **Confirmed (2026-12-27):** yes, keep origin company ID.

### What is left

- Write `learning-rules.md` before the first dream.
- The Neon SQL adapters for the three stores, with the RLS integration test on your Neon branch.
- Dreaming as a Cloudflare Workflow, scheduled weekly per company, on the chosen model.
- Embeddings and pgvector search in the deployed product.
- The Promptfoo gate run, and one dream and gate run per made-up company with the results in this file.
- The KSoR draft path for a recurring procedure (the worker proposes a draft, the expert approves it) - not built in this slice.

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would write `learning-rules.md` before any code, because it sets what counts as evidence, the scopes and the pass bar, and the code has no defaults for them on purpose. I would apply the proposed migration on a Neon branch with an RLS integration test and build the Neon adapters, since everything here runs on fakes only. Then I would run the Promptfoo gate and one dream and gate run per made-up company and record the results, rather than stopping at 36 tests with fakes.
