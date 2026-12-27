-- Step 43: the learning records in Neon, under the same tenant wall as every
-- other table. Written from the proposal in step-43-the-worker-that-learns/NOTES.md;
-- NOT applied to Neon yet - the founder reviews and runs it as the OWNER on the
-- dev branch first. company_id always comes from the tenant, never from input.
-- Additive and safe to re-run.

create extension if not exists vector;

create table if not exists experience (
  id text primary key,
  company_id text not null,
  assignment_id text not null,
  finished_at timestamptz not null,
  what_happened text not null,
  worker_output text not null,
  outcome text not null check (outcome in ('accepted', 'corrected', 'rejected')),
  correction jsonb,
  cost jsonb,
  correlation_id text not null,
  provenance jsonb not null,
  privacy jsonb,
  unique (company_id, assignment_id)
);

create table if not exists memory (
  id text primary key,
  company_id text not null,
  scope text not null check (scope in ('company', 'shared')),
  status text not null check (status in ('candidate', 'approved', 'rejected')),
  lesson text not null,
  evidence jsonb not null,
  author_model_id text not null,
  version integer not null,
  embedding vector(1024),
  created_at timestamptz not null,
  decided_at timestamptz,
  decided_by text,
  check (scope = 'company' or status = 'approved')
);
create index if not exists memory_company_idx on memory (company_id);
create index if not exists memory_embedding_idx on memory using hnsw (embedding vector_cosine_ops);

-- A candidate is a candidate by where it lives: no status column, and the
-- Dream job can write here without ever being able to write approved memory.
create table if not exists memory_candidates (
  id text primary key,
  company_id text not null,
  lesson text not null,
  evidence jsonb not null,
  author_model_id text not null,
  created_at timestamptz not null
);

alter table experience enable row level security;
alter table experience force row level security;
alter table memory enable row level security;
alter table memory force row level security;
alter table memory_candidates enable row level security;
alter table memory_candidates force row level security;

drop policy if exists experience_company on experience;
create policy experience_company on experience
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists memory_visible on memory;
create policy memory_visible on memory
  using (company_id = current_setting('app.company_id', true)
         or (scope = 'shared' and status = 'approved'))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists memory_candidates_company on memory_candidates;
create policy memory_candidates_company on memory_candidates
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- The worker writes experience rows and candidate lessons, and reads its own
-- approved memory. Approval and promotion are a person's decision, never the
-- worker's write, so the worker gets select and insert only here.
grant select, insert on experience to ledger_worker;
grant select, insert on memory to ledger_worker;
grant select, insert on memory_candidates to ledger_worker;
revoke update, truncate, references, trigger on experience, memory, memory_candidates from ledger_worker;
revoke delete on experience, memory, memory_candidates from ledger_worker;
