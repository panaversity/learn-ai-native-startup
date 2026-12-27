-- Step 32: search by meaning. pgvector in the same Neon database and the same
-- tenant rules as every other table. Run as the OWNER on the dev branch.
--
-- Naming: the ledger port already has a `documents` table (0005) for the records
-- the DSoR port reads; this search index is a separate concept, so its document
-- table is `search_documents`. `org_id` in the step's words is `company_id` here,
-- the same tenant key as every other table (Better Auth's organization).
--
-- knowledge_passages is the expert's admitted rules: shared by every company,
-- read-only to the worker, written only by the publish job (owner) from what
-- `ksor build` admitted. It has no tenant key by design and no write grant.

create extension if not exists vector;

create table if not exists search_documents (
  company_id text not null,
  id text not null,
  title text not null,
  sha256 text not null,
  created_at timestamptz not null default now(),
  primary key (company_id, id),
  unique (company_id, sha256)
);

create table if not exists passages (
  company_id text not null,
  id text not null,
  document_id text not null,
  start_line int not null,
  end_line int not null,
  text text not null,
  embedding vector(1024) not null,
  primary key (company_id, id),
  foreign key (company_id, document_id) references search_documents (company_id, id)
);

create index if not exists passages_embedding on passages using hnsw (embedding vector_cosine_ops);
create index if not exists passages_words on passages using gin (to_tsvector('simple', text));

create table if not exists knowledge_passages (
  rule_id text not null,
  version text not null,
  title text not null,
  line int not null,
  text text not null,
  embedding vector(1024) not null,
  primary key (rule_id, version, line)
);

create index if not exists knowledge_passages_embedding on knowledge_passages using hnsw (embedding vector_cosine_ops);
create index if not exists knowledge_passages_words on knowledge_passages using gin (to_tsvector('simple', text));

alter table search_documents enable row level security;
alter table search_documents force row level security;
alter table passages enable row level security;
alter table passages force row level security;

drop policy if exists search_documents_company on search_documents;
create policy search_documents_company on search_documents
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists passages_company on passages;
create policy passages_company on passages
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- The worker indexes and reads its own company; deletion needs delete.
grant select, insert, delete on search_documents to ledger_worker;
grant select, insert, delete on passages to ledger_worker;
-- The expert's rules: readable by the worker, never writable through it.
grant select on knowledge_passages to ledger_worker;

-- Neon's scoped read_write role auto-grants full DML on every new table, so take
-- back what these migrations did not intend (the same guard as 0004).
revoke update, truncate, references, trigger on search_documents, passages, knowledge_passages from ledger_worker;
revoke insert, delete on knowledge_passages from ledger_worker;
